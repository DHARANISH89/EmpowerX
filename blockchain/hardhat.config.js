/**
 * EmpowerX — Hardhat Configuration
 *
 * Targets the Flare Coston2 testnet (chainId 114).
 * Private keys and RPC URLs are loaded from .env.
 */

require("dotenv").config();
require("@nomicfoundation/hardhat-toolbox");

const COSTON2_RPC_URL =
  process.env.COSTON2_RPC_URL ||
  "https://coston2-api.flare.network/ext/C/rpc";

const PRIVATE_KEY =
  process.env.DEPLOYER_PRIVATE_KEY ||
  "0x0000000000000000000000000000000000000000000000000000000000000001";

/** @type import('hardhat/config').HardhatUserConfig */
module.exports = {
  solidity: {
    version: "0.8.20",
    settings: {
      optimizer: {
        enabled: true,
        runs: 200,
      },
      evmVersion: "paris",
    },
  },

  networks: {
    // Local Hardhat node (default)
    hardhat: {
      chainId: 31337,
    },

    // Flare Coston2 Testnet
    coston2: {
      url: COSTON2_RPC_URL,
      chainId: 114,
      accounts: [PRIVATE_KEY],
      gasPrice: 25000000000, // 25 gwei
    },
  },

  paths: {
    sources: "./contracts",
    tests: "./test",
    cache: "./cache",
    artifacts: "./artifacts",
  },

  mocha: {
    timeout: 60000, // 60s for testnet operations
  },
};
