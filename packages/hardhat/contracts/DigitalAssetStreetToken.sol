// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import { ERC20 } from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/**
 * @title DigitalAssetStreetToken
 * @notice Plantilla ERC-20 del taller (Token Launch). Oferta fija de 10.000 unidades con 18 decimales,
 *         emitidas íntegramente a quien despliega. Transferencias ordinarias: sin comisiones, sin
 *         saldo elástico y sin emisión posterior.
 *
 *         En Remix: compilar con solc 0.8.30, desplegar indicando nombre y símbolo,
 *         p. ej. ("Solar Capacity", "SOLAR").
 */
contract DigitalAssetStreetToken is ERC20 {
    uint256 public constant FIXED_SUPPLY = 10_000 ether;

    constructor(string memory name_, string memory symbol_) ERC20(name_, symbol_) {
        _mint(msg.sender, FIXED_SUPPLY);
    }
}
