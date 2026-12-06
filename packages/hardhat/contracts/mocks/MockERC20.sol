// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import { ERC20 } from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

/// @dev SOLO PARA TESTS. ERC-20 configurable (decimales, suministro y comisión por transferencia)
///      para comprobar que el mercado rechaza contratos fuera del modelo del laboratorio.
contract MockERC20 is ERC20 {
    uint8 private immutable _decimals;
    uint256 public immutable feeBps;

    constructor(uint8 decimals_, uint256 supply, uint256 feeBps_) ERC20("Mock", "MOCK") {
        _decimals = decimals_;
        feeBps = feeBps_;
        _mint(msg.sender, supply);
    }

    function decimals() public view override returns (uint8) {
        return _decimals;
    }

    function _update(address from, address to, uint256 value) internal override {
        if (feeBps == 0 || from == address(0) || to == address(0)) {
            super._update(from, to, value);
            return;
        }
        uint256 fee = (value * feeBps) / 10_000;
        super._update(from, address(0), fee);
        super._update(from, to, value - fee);
    }
}
