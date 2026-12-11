// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import { ERC721 } from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";
import { Base64 } from "@openzeppelin/contracts/utils/Base64.sol";
import { Strings } from "@openzeppelin/contracts/utils/Strings.sol";

/// @notice Vista del mercado que necesita el pase (común a todas las versiones del mercado).
interface IDigitalAssetStreetMarket {
    function milestones(address account) external view returns (bool poolCreated, bool bought, bool sold);
}

/**
 * @title DigitalAssetStreetPass
 * @notice Pase NFT «MIAX Digital Asset Street — Genesis Edition» (colección DigitalAssetStreet Genesis).
 *         Recuerdo del laboratorio, sin valor de acreditación académica.
 *
 *         - Se reclama en cualquier momento con los tres hitos en cadena de la wallet (pool creado, compra y
 *           venta en un mercado ajeno), o con una excepción docente. Los hitos se suman entre todos los mercados
 *           registrados (p. ej. el mercado del taller y versiones posteriores), cada uno por separado.
 *         - Quien no llegue a los tres hitos puede solicitar la excepción; el profesor la concede o la rechaza.
 *         - Una emisión por wallet. Intransferible (ERC-5192): queda vinculado a la wallet que lo reclama.
 *         - Metadatos generados en cadena, sin nombres ni datos personales.
 */
contract DigitalAssetStreetPass is ERC721, Ownable {
    using Strings for uint256;
    using Strings for address;

    /// @dev Identificador de interfaz de ERC-5192 (Minimal Soulbound NFTs).
    bytes4 internal constant IERC5192_ID = 0xb45a3c0e;

    /// @notice Mercados cuyos hitos cuentan para el pase.
    IDigitalAssetStreetMarket[] internal _markets;
    string public edition;
    string public networkName;
    string public imageURI;

    uint256 public totalMinted;
    /// @notice Pase de cada wallet (0 = sin pase). Los identificadores empiezan en 1.
    mapping(address account => uint256 tokenId) public passOf;
    /// @notice Excepciones docentes: permiten reclamar sin los tres hitos.
    mapping(address account => bool) public exception;
    /// @notice Solicitudes de excepción pendientes de respuesta del profesor.
    mapping(address account => bool) public exceptionRequested;

    /// @dev ERC-5192: el pase queda bloqueado desde su emisión.
    event Locked(uint256 tokenId);
    event ExceptionSet(address indexed account, bool granted);
    event ExceptionRequested(address indexed account);
    event ExceptionRequestCleared(address indexed account);
    event MarketAdded(address indexed market);
    /// @dev ERC-7572: metadatos de la colección (OpenSea).
    event ContractURIUpdated();
    event ImageURISet(string imageURI);
    /// @dev ERC-4906: avisa a los exploradores de que cambian los metadatos.
    event BatchMetadataUpdate(uint256 fromTokenId, uint256 toTokenId);

    error AlreadyEligible();
    error AlreadyRequested();
    error DuplicateMarket();
    error AlreadyClaimed(uint256 tokenId);
    error NotEligible(bool poolCreated, bool bought, bool sold);
    error Soulbound();

    constructor(
        address owner_,
        IDigitalAssetStreetMarket[] memory markets_,
        string memory edition_,
        string memory networkName_,
        string memory imageURI_
    ) ERC721("DigitalAssetStreet Genesis", "DASG") Ownable(owner_) {
        for (uint256 i = 0; i < markets_.length; i++) _addMarket(markets_[i]);
        edition = edition_;
        networkName = networkName_;
        imageURI = imageURI_;
    }

    // ───────────────────────────── Reclamación ─────────────────────────────

    /// @notice «Reclamar NFT».
    function claim() external returns (uint256 tokenId) {
        if (passOf[msg.sender] != 0) revert AlreadyClaimed(passOf[msg.sender]);
        if (!exception[msg.sender]) {
            (bool poolCreated, bool bought, bool sold) = milestones(msg.sender);
            if (!(poolCreated && bought && sold)) revert NotEligible(poolCreated, bought, sold);
        }

        // Estado antes de emitir. _mint no llama al receptor, así que no hay reentrada.
        tokenId = ++totalMinted;
        passOf[msg.sender] = tokenId;
        if (exceptionRequested[msg.sender]) {
            exceptionRequested[msg.sender] = false;
            emit ExceptionRequestCleared(msg.sender);
        }
        _mint(msg.sender, tokenId);
        emit Locked(tokenId);
    }

    /// @notice «Solicitar excepción»: para quien no reúne los tres hitos (p. ej. analistas). Sin texto.
    function requestException() external {
        if (passOf[msg.sender] != 0) revert AlreadyClaimed(passOf[msg.sender]);
        if (exception[msg.sender]) revert AlreadyEligible();
        (bool poolCreated, bool bought, bool sold) = milestones(msg.sender);
        if (poolCreated && bought && sold) revert AlreadyEligible();
        if (exceptionRequested[msg.sender]) revert AlreadyRequested();
        exceptionRequested[msg.sender] = true;
        emit ExceptionRequested(msg.sender);
    }

    /// @notice Hitos de `account` sumados entre todos los mercados registrados.
    function milestones(address account) public view returns (bool poolCreated, bool bought, bool sold) {
        for (uint256 i = 0; i < _markets.length; i++) {
            (bool p, bool b, bool s) = _markets[i].milestones(account);
            poolCreated = poolCreated || p;
            bought = bought || b;
            sold = sold || s;
        }
    }

    /// @notice Estado de una wallet para la dApp: qué cumple y si ya puede reclamar.
    function status(
        address account
    )
        external
        view
        returns (
            bool poolCreated,
            bool bought,
            bool sold,
            bool hasException,
            bool requested,
            uint256 tokenId,
            bool canClaim
        )
    {
        (poolCreated, bought, sold) = milestones(account);
        hasException = exception[account];
        requested = exceptionRequested[account];
        tokenId = passOf[account];
        canClaim = tokenId == 0 && (hasException || (poolCreated && bought && sold));
    }

    function getMarkets() external view returns (IDigitalAssetStreetMarket[] memory) {
        return _markets;
    }

    // ───────────────────────────── Profesor ─────────────────────────────

    /// @notice Concede o retira excepciones docentes. Conceder atiende la solicitud pendiente, si la hay.
    function setExceptions(address[] calldata accounts, bool granted) external onlyOwner {
        for (uint256 i = 0; i < accounts.length; i++) {
            exception[accounts[i]] = granted;
            emit ExceptionSet(accounts[i], granted);
            if (granted) _clearRequest(accounts[i]);
        }
    }

    /// @notice Rechaza solicitudes de excepción. El alumno puede volver a solicitarla.
    function rejectRequests(address[] calldata accounts) external onlyOwner {
        for (uint256 i = 0; i < accounts.length; i++) _clearRequest(accounts[i]);
    }

    /// @notice Incorpora un mercado nuevo cuyos hitos también cuentan (nueva versión del mercado).
    function addMarket(IDigitalAssetStreetMarket market_) external onlyOwner {
        _addMarket(market_);
    }

    function setImageURI(string calldata imageURI_) external onlyOwner {
        imageURI = imageURI_;
        emit ImageURISet(imageURI_);
        emit BatchMetadataUpdate(1, type(uint256).max);
        emit ContractURIUpdated();
    }

    function _clearRequest(address account) internal {
        if (exceptionRequested[account]) {
            exceptionRequested[account] = false;
            emit ExceptionRequestCleared(account);
        }
    }

    function _addMarket(IDigitalAssetStreetMarket market_) internal {
        for (uint256 i = 0; i < _markets.length; i++) if (_markets[i] == market_) revert DuplicateMarket();
        _markets.push(market_);
        emit MarketAdded(address(market_));
    }

    // ───────────────────────────── Intransferible ─────────────────────────────

    /// @notice ERC-5192: todos los pases están bloqueados.
    function locked(uint256 tokenId) external view returns (bool) {
        _requireOwned(tokenId);
        return true;
    }

    /// @dev Solo se permite la emisión: ni transferencias ni quemas.
    function _update(address to, uint256 tokenId, address auth) internal override returns (address) {
        if (_ownerOf(tokenId) != address(0)) revert Soulbound();
        return super._update(to, tokenId, auth);
    }

    function approve(address, uint256) public pure override {
        revert Soulbound();
    }

    function setApprovalForAll(address, bool) public pure override {
        revert Soulbound();
    }

    function supportsInterface(bytes4 interfaceId) public view override returns (bool) {
        return interfaceId == IERC5192_ID || interfaceId == bytes4(0x49064906) || super.supportsInterface(interfaceId);
    }

    // ───────────────────────────── Metadatos ─────────────────────────────

    /// @notice ERC-7572: nombre, descripción e imagen de la colección en OpenSea.
    function contractURI() external view returns (string memory) {
        string memory json = string.concat(
            unicode'{"name":"DigitalAssetStreet Genesis","description":"Colección de pases del laboratorio MIAX Digital Asset Street (',
            edition,
            unicode'). Cada pase conmemora la participación en el laboratorio: creación de un token, su mercado y operaciones de compra y venta. Recuerdo del laboratorio, sin valor de acreditación académica. Intransferible.","image":"',
            imageURI,
            '","external_link":"https://miax.truecrimeando.com"}'
        );
        return string.concat("data:application/json;base64,", Base64.encode(bytes(json)));
    }

    function tokenURI(uint256 tokenId) public view override returns (string memory) {
        _requireOwned(tokenId);
        return string.concat("data:application/json;base64,", Base64.encode(bytes(_json(tokenId))));
    }

    function _json(uint256 tokenId) internal view returns (string memory) {
        string memory id = tokenId.toString();
        return
            string.concat(
                unicode'{"name":"MIAX Digital Asset Street — Genesis Edition #',
                id,
                unicode'","description":"Pase de la colección DigitalAssetStreet Genesis: conmemora la participación en el laboratorio MIAX Digital Asset Street (',
                edition,
                unicode'). Recuerdo del laboratorio, sin valor de acreditación académica. Intransferible.","image":"',
                imageURI,
                '","external_url":"https://sepolia.etherscan.io/nft/',
                address(this).toHexString(),
                "/",
                id,
                '","attributes":',
                _attributes(id),
                "}"
            );
    }

    function _attributes(string memory id) internal view returns (string memory) {
        return
            string.concat(
                unicode'[{"trait_type":"Colección","value":"DigitalAssetStreet Genesis"},',
                '{"trait_type":"Logro","value":"Digital Asset Builder"},',
                unicode'{"trait_type":"Distinción","value":"Genesis Participant"},',
                unicode'{"trait_type":"Edición","value":"',
                edition,
                unicode'"},{"trait_type":"Año","value":"2026"},{"trait_type":"Red","value":"',
                networkName,
                '"},{"trait_type":"Identificador","value":"',
                id,
                '"}]'
            );
    }
}
