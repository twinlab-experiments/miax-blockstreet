// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import { IERC20 } from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import { IERC20Metadata } from "@openzeppelin/contracts/token/ERC20/extensions/IERC20Metadata.sol";
import { SafeERC20 } from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";
import { ReentrancyGuard } from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
import { SafeCast } from "@openzeppelin/contracts/utils/math/SafeCast.sol";

/**
 * @title DigitalAssetStreetMarket
 * @notice Registro de mercados y motor de producto constante SIN comisión del taller MIAX DigitalAssetStreet.
 *         Todos los pools (TOKEN/mEUR) viven en este contrato: el alumno solo autoriza a una dirección.
 *
 *         Sean x las unidades del token e y las de mEUR de un pool:
 *           - precio marginal      = y / x
 *           - compra de q mEUR     → x·q / (y + q) tokens
 *           - venta de t tokens    → y·t / (x + t) mEUR
 *         La salida se redondea hacia abajo y las reservas se actualizan con lo efectivamente transferido.
 *
 *         Versión 2. Ciclo reversible controlado por el profesor:
 *           - Open: los equipos crean su mercado en cualquier momento y se opera; la liquidez queda bloqueada.
 *           - Closed: bloque de corte y retirada de reservas por cada aportante.
 *           - Reabrir: vuelve a Open; un equipo que retiró puede volver a aportar liquidez a su mismo pool.
 *         La pausa detiene nuevas operaciones.
 */
contract DigitalAssetStreetMarket is Ownable, ReentrancyGuard {
    using SafeERC20 for IERC20;
    using SafeCast for uint256;

    enum Phase {
        Open,
        Closed
    }

    struct Pool {
        address token;
        address creator;
        bool demo;
        bool withdrawn;
        uint256 reserveToken;
        uint256 reserveMEUR;
        uint256 initialToken;
        uint256 initialMEUR;
        uint256 volumeMEUR;
        uint256 swapCount;
        uint256 createdAtBlock;
        uint256 uniqueBuyers;
    }

    /// @notice Operación registrada en cadena (últimas operaciones y evolución del precio sin indexador).
    struct Trade {
        address trader;
        bool isBuy;
        uint64 blockNumber;
        uint128 amountIn;
        uint128 amountOut;
        uint128 reserveToken;
        uint128 reserveMEUR;
    }

    /// @notice Flujos acumulados de una wallet en un pool (coste y efectivo recuperado).
    struct Position {
        uint256 meurSpent;
        uint256 meurRecovered;
        uint256 tokensBought;
        uint256 tokensSold;
    }

    /// @notice Oferta exigida a los ERC-20 de los equipos (plantilla del taller).
    uint256 public constant REQUIRED_SUPPLY = 10_000 ether;
    /// @notice Profundidades permitidas a los equipos (misma cantidad de token y de mEUR).
    uint256 public constant DEPTH_SMALL = 1_000 ether;
    uint256 public constant DEPTH_LARGE = 2_000 ether;

    IERC20 public immutable meur;

    Phase public phase;
    bool public paused;
    /// @notice Bloque registrado en el último «Cerrar mercado». 0 si nunca se ha cerrado.
    uint256 public cutoffBlock;
    /// @notice Número de cierres realizados (sesiones completadas).
    uint256 public closeCount;

    Pool[] internal _pools;
    mapping(address creator => uint256 poolIdPlusOne) internal _poolOfCreator;
    /// @notice Tokens ya registrados por un equipo (una dirección duplicada remite al mercado existente).
    mapping(address token => uint256 poolIdPlusOne) internal _poolOfToken;

    /// @notice Hitos individuales: compra y venta en un mercado ajeno.
    mapping(address account => bool) public hasBoughtForeign;
    mapping(address account => bool) public hasSoldForeign;

    mapping(uint256 poolId => Trade[]) internal _trades;
    mapping(uint256 poolId => mapping(address account => Position)) internal _positions;
    mapping(uint256 poolId => mapping(address account => bool)) internal _hasBoughtPool;

    event PoolCreated(
        uint256 indexed poolId,
        address indexed token,
        address indexed creator,
        bool demo,
        uint256 tokenAmount,
        uint256 meurAmount
    );
    event Swap(
        uint256 indexed poolId,
        address indexed trader,
        bool isBuy,
        uint256 amountIn,
        uint256 amountOut,
        uint256 reserveToken,
        uint256 reserveMEUR
    );
    event PhaseChanged(Phase phase, uint256 blockNumber);
    event PausedSet(bool paused);
    event LiquidityWithdrawn(uint256 indexed poolId, address indexed creator, uint256 tokenAmount, uint256 meurAmount);
    event LiquidityAdded(uint256 indexed poolId, address indexed creator, uint256 tokenAmount, uint256 meurAmount);

    error WrongPhase(Phase expected, Phase current);
    error MarketPaused();
    error InvalidDepth();
    error InvalidToken();
    error TokenAlreadyRegistered(uint256 poolId);
    error CreatorAlreadyHasPool(uint256 poolId);
    error UnsupportedToken();
    error TransferAmountMismatch();
    error UnknownPool();
    error ZeroAmount();
    error ZeroOutput();
    error Expired();
    error InsufficientOutput(uint256 amountOut, uint256 minAmountOut);
    error OwnPoolNotTradable();
    error NotPoolCreator();
    error AlreadyWithdrawn();
    error NotWithdrawn();
    error PoolWithdrawn();

    constructor(address owner_, IERC20 meur_) Ownable(owner_) {
        meur = meur_;
        emit PhaseChanged(Phase.Open, block.number);
    }

    // ───────────────────────────── Fases (profesor) ─────────────────────────────

    /// @notice «Cerrar mercado»: registra el bloque de corte, detiene los swaps y habilita la retirada.
    function closeMarket() external onlyOwner {
        _requirePhase(Phase.Open);
        phase = Phase.Closed;
        cutoffBlock = block.number;
        closeCount += 1;
        emit PhaseChanged(Phase.Closed, block.number);
    }

    /// @notice «Reabrir mercado»: vuelven los intercambios. Los pools no retirados conservan sus reservas.
    function reopenMarket() external onlyOwner {
        _requirePhase(Phase.Closed);
        phase = Phase.Open;
        emit PhaseChanged(Phase.Open, block.number);
    }

    /// @notice Pausa reversible: detiene nuevas operaciones y permite consultas.
    function setPaused(bool paused_) external onlyOwner {
        paused = paused_;
        emit PausedSet(paused_);
    }

    // ───────────────────────────── Creación de mercados ─────────────────────────────

    /**
     * @notice DigitalAssetStreet Factory: registra el ERC-20 del equipo y aporta `depth` unidades del token
     *         y `depth` mEUR en una única operación atómica (requiere aprobaciones previas de ambos).
     * @param token ERC-20 del equipo (18 decimales, oferta de 10.000).
     * @param depth 1.000 o 2.000 unidades (en wei, 18 decimales).
     */
    function createPool(address token, uint256 depth) external nonReentrant returns (uint256 poolId) {
        _requirePhase(Phase.Open);
        _requireNotPaused();
        _requireDepth(depth);
        if (token == address(0) || token == address(meur) || token.code.length == 0) revert InvalidToken();
        if (_poolOfToken[token] != 0) revert TokenAlreadyRegistered(_poolOfToken[token] - 1);
        if (_poolOfCreator[msg.sender] != 0) revert CreatorAlreadyHasPool(_poolOfCreator[msg.sender] - 1);
        if (IERC20Metadata(token).decimals() != 18 || IERC20(token).totalSupply() != REQUIRED_SUPPLY) {
            revert UnsupportedToken();
        }

        poolId = _createPool(token, depth, depth, false);
        _poolOfCreator[msg.sender] = poolId + 1;
        _poolOfToken[token] = poolId + 1;
    }

    /**
     * @notice Pools de referencia del profesor (A, B, Market Shock...). Admite cualquier proporción
     *         y varios pools del mismo token, distinguidos por identificador.
     */
    function createDemoPool(
        address token,
        uint256 tokenAmount,
        uint256 meurAmount
    ) external onlyOwner nonReentrant returns (uint256 poolId) {
        _requirePhase(Phase.Open);
        if (token == address(0) || token == address(meur) || token.code.length == 0) revert InvalidToken();
        poolId = _createPool(token, tokenAmount, meurAmount, true);
    }

    function _createPool(
        address token,
        uint256 tokenAmount,
        uint256 meurAmount,
        bool demo
    ) internal returns (uint256 poolId) {
        if (tokenAmount == 0 || meurAmount == 0) revert ZeroAmount();
        // Si falla cualquiera de las dos transferencias, revierte todo: ninguna reserva se incorpora.
        uint256 receivedToken = _pull(IERC20(token), tokenAmount);
        uint256 receivedMEUR = _pull(meur, meurAmount);
        if (receivedToken != tokenAmount || receivedMEUR != meurAmount) revert TransferAmountMismatch();

        poolId = _pools.length;
        _pools.push(
            Pool({
                token: token,
                creator: msg.sender,
                demo: demo,
                withdrawn: false,
                reserveToken: tokenAmount,
                reserveMEUR: meurAmount,
                initialToken: tokenAmount,
                initialMEUR: meurAmount,
                volumeMEUR: 0,
                swapCount: 0,
                createdAtBlock: block.number,
                uniqueBuyers: 0
            })
        );
        emit PoolCreated(poolId, token, msg.sender, demo, tokenAmount, meurAmount);
    }

    // ───────────────────────────── Intercambios ─────────────────────────────

    /**
     * @notice Compra: entrega `meurIn` mEUR y recibe tokens del pool.
     * @param minTokensOut Salida mínima aceptada (tolerancia). Si la cotización empeora, revierte.
     * @param deadline Marca de tiempo límite de ejecución.
     */
    function buy(
        uint256 poolId,
        uint256 meurIn,
        uint256 minTokensOut,
        uint256 deadline
    ) external nonReentrant returns (uint256 tokensOut) {
        Pool storage p = _tradablePool(poolId, meurIn, deadline);

        uint256 received = _pull(meur, meurIn);
        tokensOut = getAmountOut(received, p.reserveMEUR, p.reserveToken);
        if (tokensOut == 0) revert ZeroOutput();
        if (tokensOut < minTokensOut) revert InsufficientOutput(tokensOut, minTokensOut);

        p.reserveMEUR += received;
        p.reserveToken -= tokensOut;
        p.volumeMEUR += received;
        p.swapCount += 1;
        Position storage pos = _positions[poolId][msg.sender];
        pos.meurSpent += received;
        pos.tokensBought += tokensOut;
        if (msg.sender != owner()) {
            hasBoughtForeign[msg.sender] = true;
            if (!_hasBoughtPool[poolId][msg.sender]) {
                _hasBoughtPool[poolId][msg.sender] = true;
                p.uniqueBuyers += 1;
            }
        }
        _recordTrade(poolId, p, true, received, tokensOut);

        IERC20(p.token).safeTransfer(msg.sender, tokensOut);
        emit Swap(poolId, msg.sender, true, received, tokensOut, p.reserveToken, p.reserveMEUR);
    }

    /**
     * @notice Venta: entrega `tokensIn` tokens y recibe mEUR del pool.
     * @param minMeurOut Salida mínima aceptada (tolerancia). Si la cotización empeora, revierte.
     * @param deadline Marca de tiempo límite de ejecución.
     */
    function sell(
        uint256 poolId,
        uint256 tokensIn,
        uint256 minMeurOut,
        uint256 deadline
    ) external nonReentrant returns (uint256 meurOut) {
        Pool storage p = _tradablePool(poolId, tokensIn, deadline);

        uint256 received = _pull(IERC20(p.token), tokensIn);
        meurOut = getAmountOut(received, p.reserveToken, p.reserveMEUR);
        if (meurOut == 0) revert ZeroOutput();
        if (meurOut < minMeurOut) revert InsufficientOutput(meurOut, minMeurOut);

        p.reserveToken += received;
        p.reserveMEUR -= meurOut;
        p.volumeMEUR += meurOut;
        p.swapCount += 1;
        Position storage pos = _positions[poolId][msg.sender];
        pos.meurRecovered += meurOut;
        pos.tokensSold += received;
        if (msg.sender != owner()) hasSoldForeign[msg.sender] = true;
        _recordTrade(poolId, p, false, received, meurOut);

        meur.safeTransfer(msg.sender, meurOut);
        emit Swap(poolId, msg.sender, false, received, meurOut, p.reserveToken, p.reserveMEUR);
    }

    // ───────────────────────────── Retirada tras el cierre ─────────────────────────────

    /// @notice Con el mercado cerrado, el aportante retira las reservas remanentes de su pool.
    function withdrawLiquidity(uint256 poolId) external nonReentrant {
        _requirePhase(Phase.Closed);
        Pool storage p = _pool(poolId);
        if (msg.sender != p.creator) revert NotPoolCreator();
        if (p.withdrawn) revert AlreadyWithdrawn();

        p.withdrawn = true;
        uint256 tokenAmount = p.reserveToken;
        uint256 meurAmount = p.reserveMEUR;
        p.reserveToken = 0;
        p.reserveMEUR = 0;

        IERC20(p.token).safeTransfer(msg.sender, tokenAmount);
        meur.safeTransfer(msg.sender, meurAmount);
        emit LiquidityWithdrawn(poolId, msg.sender, tokenAmount, meurAmount);
    }

    /**
     * @notice Tras una retirada y con el mercado reabierto, el aportante vuelve a dotar su pool.
     *         Pools de equipo: `depth` unidades de token y de mEUR (precio inicial 1). Pools de demostración:
     *         cualquier proporción. Las estadísticas acumuladas (volumen, operaciones) se conservan.
     */
    function addLiquidity(uint256 poolId, uint256 tokenAmount, uint256 meurAmount) external nonReentrant {
        _requirePhase(Phase.Open);
        _requireNotPaused();
        Pool storage p = _pool(poolId);
        if (msg.sender != p.creator) revert NotPoolCreator();
        if (!p.withdrawn) revert NotWithdrawn();
        if (!p.demo) {
            if (tokenAmount != meurAmount) revert InvalidDepth();
            _requireDepth(tokenAmount);
        }
        if (tokenAmount == 0 || meurAmount == 0) revert ZeroAmount();
        uint256 receivedToken = _pull(IERC20(p.token), tokenAmount);
        uint256 receivedMEUR = _pull(meur, meurAmount);
        if (receivedToken != tokenAmount || receivedMEUR != meurAmount) revert TransferAmountMismatch();

        p.withdrawn = false;
        p.reserveToken = tokenAmount;
        p.reserveMEUR = meurAmount;
        p.initialToken = tokenAmount;
        p.initialMEUR = meurAmount;
        emit LiquidityAdded(poolId, msg.sender, tokenAmount, meurAmount);
    }

    // ───────────────────────────── Lecturas ─────────────────────────────

    /// @notice Producto constante sin comisión: amountIn · reserveOut / (reserveIn + amountIn), redondeo hacia abajo.
    function getAmountOut(uint256 amountIn, uint256 reserveIn, uint256 reserveOut) public pure returns (uint256) {
        if (amountIn == 0) return 0;
        return (amountIn * reserveOut) / (reserveIn + amountIn);
    }

    /// @notice Tokens que se recibirían hoy al comprar con `meurIn` mEUR.
    function quoteBuy(uint256 poolId, uint256 meurIn) external view returns (uint256) {
        Pool storage p = _pool(poolId);
        return getAmountOut(meurIn, p.reserveMEUR, p.reserveToken);
    }

    /// @notice mEUR que se recibirían hoy al vender `tokensIn` tokens.
    function quoteSell(uint256 poolId, uint256 tokensIn) external view returns (uint256) {
        Pool storage p = _pool(poolId);
        return getAmountOut(tokensIn, p.reserveToken, p.reserveMEUR);
    }

    /// @notice Precio marginal y/x en mEUR por token, escalado a 18 decimales.
    function spotPrice(uint256 poolId) external view returns (uint256) {
        Pool storage p = _pool(poolId);
        if (p.reserveToken == 0) return 0;
        return (p.reserveMEUR * 1e18) / p.reserveToken;
    }

    function poolCount() external view returns (uint256) {
        return _pools.length;
    }

    function getPool(uint256 poolId) external view returns (Pool memory) {
        return _pool(poolId);
    }

    function getPools() external view returns (Pool[] memory) {
        return _pools;
    }

    /// @notice Pool creado por `creator` (equipo), si existe.
    function poolOfCreator(address creator) external view returns (bool exists, uint256 poolId) {
        uint256 v = _poolOfCreator[creator];
        return (v != 0, v == 0 ? 0 : v - 1);
    }

    /// @notice Pool de equipo registrado para `token`, si existe.
    function poolOfToken(address token) external view returns (bool exists, uint256 poolId) {
        uint256 v = _poolOfToken[token];
        return (v != 0, v == 0 ? 0 : v - 1);
    }

    /// @notice Hitos en cadena de una wallet: pool propio creado, compra y venta en mercado ajeno.
    function milestones(address account) external view returns (bool poolCreated, bool bought, bool sold) {
        return (_poolOfCreator[account] != 0, hasBoughtForeign[account], hasSoldForeign[account]);
    }

    /// @notice Últimas `limit` operaciones de un pool, de la más reciente a la más antigua.
    function getRecentTrades(uint256 poolId, uint256 limit) external view returns (Trade[] memory out) {
        _pool(poolId);
        Trade[] storage all = _trades[poolId];
        uint256 n = limit < all.length ? limit : all.length;
        out = new Trade[](n);
        for (uint256 i = 0; i < n; i++) out[i] = all[all.length - 1 - i];
    }

    /// @notice Número de operaciones registradas en un pool.
    function tradeCount(uint256 poolId) external view returns (uint256) {
        return _trades[poolId].length;
    }

    /// @notice Posición de `account` en cada pool (mismo orden que `getPools`).
    function getPositions(address account) external view returns (Position[] memory out) {
        out = new Position[](_pools.length);
        for (uint256 i = 0; i < _pools.length; i++) out[i] = _positions[i][account];
    }

    // ───────────────────────────── Internas ─────────────────────────────

    function _recordTrade(uint256 poolId, Pool storage p, bool isBuy, uint256 amountIn, uint256 amountOut) internal {
        _trades[poolId].push(
            Trade({
                trader: msg.sender,
                isBuy: isBuy,
                blockNumber: block.number.toUint64(),
                amountIn: amountIn.toUint128(),
                amountOut: amountOut.toUint128(),
                reserveToken: p.reserveToken.toUint128(),
                reserveMEUR: p.reserveMEUR.toUint128()
            })
        );
    }

    function _tradablePool(uint256 poolId, uint256 amountIn, uint256 deadline) internal view returns (Pool storage p) {
        _requirePhase(Phase.Open);
        _requireNotPaused();
        if (block.timestamp > deadline) revert Expired();
        if (amountIn == 0) revert ZeroAmount();
        p = _pool(poolId);
        if (p.withdrawn) revert PoolWithdrawn();
        // En los pools de equipo, el creador no opera contra su propia liquidez y el profesor no
        // altera los precios de los alumnos. Los pools de demostración admiten a cualquiera.
        if (!p.demo && (msg.sender == p.creator || msg.sender == owner())) revert OwnPoolNotTradable();
    }

    function _pool(uint256 poolId) internal view returns (Pool storage) {
        if (poolId >= _pools.length) revert UnknownPool();
        return _pools[poolId];
    }

    /// @dev Transfiere desde el emisor y devuelve lo efectivamente recibido.
    function _pull(IERC20 token, uint256 amount) internal returns (uint256 received) {
        uint256 before = token.balanceOf(address(this));
        token.safeTransferFrom(msg.sender, address(this), amount);
        received = token.balanceOf(address(this)) - before;
    }

    function _requirePhase(Phase expected) internal view {
        if (phase != expected) revert WrongPhase(expected, phase);
    }

    function _requireDepth(uint256 depth) internal pure {
        if (depth != DEPTH_SMALL && depth != DEPTH_LARGE) revert InvalidDepth();
    }

    function _requireNotPaused() internal view {
        if (paused) revert MarketPaused();
    }
}
