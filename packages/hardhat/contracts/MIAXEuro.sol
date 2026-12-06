// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import { ERC20 } from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import { Ownable } from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title MIAX Euro (mEUR)
 * @notice Moneda ficticia del taller MIAX BlockStreet. ERC-20 de prueba sin convertibilidad.
 *         Cada wallet puede reclamar 10.000 mEUR una única vez por edición (un despliegue = una edición).
 */
contract MIAXEuro is ERC20, Ownable {
    uint256 public constant CLAIM_AMOUNT = 10_000 ether;

    /// @notice Identificador de la edición, p. ej. "MIAX14 Genesis Edition".
    string public edition;

    mapping(address => bool) public hasClaimed;

    event Claimed(address indexed account, uint256 amount);

    error AlreadyClaimed();

    constructor(address owner_, string memory edition_) ERC20("MIAX Euro", "mEUR") Ownable(owner_) {
        edition = edition_;
    }

    /// @notice Entrega la asignación inicial. El límite se aplica en contrato: un segundo intento revierte.
    function claim() external {
        if (hasClaimed[msg.sender]) revert AlreadyClaimed();
        hasClaimed[msg.sender] = true;
        _mint(msg.sender, CLAIM_AMOUNT);
        emit Claimed(msg.sender, CLAIM_AMOUNT);
    }

    /// @notice Emisión docente para dotar los pools de demostración. No cuenta como asignación de alumno.
    function mint(address to, uint256 amount) external onlyOwner {
        _mint(to, amount);
    }
}
