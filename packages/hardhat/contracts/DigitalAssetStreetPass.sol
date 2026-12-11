// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import { ERC721 } from "@openzeppelin/contracts/token/ERC721/ERC721.sol";
import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";
import { Base64 } from "@openzeppelin/contracts/utils/Base64.sol";
import { Strings } from "@openzeppelin/contracts/utils/Strings.sol";

/// @notice Vistas del mercado que necesita el pase.
interface IDigitalAssetStreetMarket {
    /// @dev 0 Launch, 1 Open, 2 Closed.
    function phase() external view returns (uint8);
    function milestones(address account) external view returns (bool poolCreated, bool bought, bool sold);
}

/**
 * @title DigitalAssetStreetPass
 * @notice Pase NFT «MIAX Digital Asset Street — Genesis Edition» (colección DigitalAssetStreet Genesis).
 *         Recuerdo del laboratorio, sin valor de acreditación académica.
 *
 *         - Se reclama con el mercado cerrado y los tres hitos en cadena de la wallet (pool creado, compra y
 *           venta en un mercado ajeno), o con una excepción docente registrada por el profesor.
 *         - Una emisión por wallet. Intransferible (ERC-5192): queda vinculado a la wallet que lo reclama.
 *         - Metadatos generados en cadena, sin nombres ni datos personales.
 */
contract DigitalAssetStreetPass is ERC721, Ownable {
    using Strings for uint256;
    using Strings for address;

    uint8 internal constant PHASE_CLOSED = 2;
    /// @dev Identificador de interfaz de ERC-5192 (Minimal Soulbound NFTs).
    bytes4 internal constant IERC5192_ID = 0xb45a3c0e;

    IDigitalAssetStreetMarket public immutable market;
    string public edition;
    string public networkName;
    string public imageURI;

    uint256 public totalMinted;
    /// @notice Pase de cada wallet (0 = sin pase). Los identificadores empiezan en 1.
    mapping(address account => uint256 tokenId) public passOf;
    /// @notice Excepciones docentes: permiten reclamar sin los tres hitos.
    mapping(address account => bool) public exception;

    /// @dev ERC-5192: el pase queda bloqueado desde su emisión.
    event Locked(uint256 tokenId);
    event ExceptionSet(address indexed account, bool granted);
    event ImageURISet(string imageURI);
    /// @dev ERC-4906: avisa a los exploradores de que cambian los metadatos.
    event BatchMetadataUpdate(uint256 fromTokenId, uint256 toTokenId);

    error MarketNotClosed();
    error AlreadyClaimed(uint256 tokenId);
    error NotEligible(bool poolCreated, bool bought, bool sold);
    error Soulbound();

    constructor(
        address owner_,
        IDigitalAssetStreetMarket market_,
        string memory edition_,
        string memory networkName_,
        string memory imageURI_
    ) ERC721("DigitalAssetStreet Genesis", "DASG") Ownable(owner_) {
        market = market_;
        edition = edition_;
        networkName = networkName_;
        imageURI = imageURI_;
    }

    // ───────────────────────────── Reclamación ─────────────────────────────

    /// @notice «Reclamar NFT».
    function claim() external returns (uint256 tokenId) {
        if (market.phase() != PHASE_CLOSED) revert MarketNotClosed();
        if (passOf[msg.sender] != 0) revert AlreadyClaimed(passOf[msg.sender]);
        if (!exception[msg.sender]) {
            (bool poolCreated, bool bought, bool sold) = market.milestones(msg.sender);
            if (!(poolCreated && bought && sold)) revert NotEligible(poolCreated, bought, sold);
        }

        // Estado antes de emitir. _mint no llama al receptor, así que no hay reentrada.
        tokenId = ++totalMinted;
        passOf[msg.sender] = tokenId;
        _mint(msg.sender, tokenId);
        emit Locked(tokenId);
    }

    /// @notice Estado de una wallet para la dApp: qué cumple y si ya puede reclamar.
    function status(
        address account
    )
        external
        view
        returns (
            bool closed,
            bool poolCreated,
            bool bought,
            bool sold,
            bool hasException,
            uint256 tokenId,
            bool canClaim
        )
    {
        closed = market.phase() == PHASE_CLOSED;
        (poolCreated, bought, sold) = market.milestones(account);
        hasException = exception[account];
        tokenId = passOf[account];
        canClaim = closed && tokenId == 0 && (hasException || (poolCreated && bought && sold));
    }

    // ───────────────────────────── Profesor ─────────────────────────────

    /// @notice Concede o retira excepciones docentes (p. ej. analistas cuyo mercado creó el compañero).
    function setExceptions(address[] calldata accounts, bool granted) external onlyOwner {
        for (uint256 i = 0; i < accounts.length; i++) {
            exception[accounts[i]] = granted;
            emit ExceptionSet(accounts[i], granted);
        }
    }

    function setImageURI(string calldata imageURI_) external onlyOwner {
        imageURI = imageURI_;
        emit ImageURISet(imageURI_);
        emit BatchMetadataUpdate(1, type(uint256).max);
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
