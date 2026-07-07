"""
EmpowerX Backend — Blockchain Integration Service.

Connects to the Flare Coston2 testnet via Web3.py to query and verify
user subscription status from the EmpowerXSubscription smart contract.
"""

from __future__ import annotations

import asyncio
import json
import logging
import os
from typing import Any, Callable, Dict

from web3 import AsyncWeb3, Web3
from web3.exceptions import Web3Exception
from web3.providers import AsyncHTTPProvider

from app.core.config import settings

logger = logging.getLogger(__name__)

# Fallback ABI in case the deployment artifact is not yet compiled/generated
FALLBACK_ABI = [
    {
        "inputs": [{"internalType": "address", "name": "_user", "type": "address"}],
        "name": "isSubscribed",
        "outputs": [{"internalType": "bool", "name": "", "type": "bool"}],
        "stateMutability": "view",
        "type": "function"
    },
    {
        "inputs": [{"internalType": "address", "name": "_user", "type": "address"}],
        "name": "getSubscription",
        "outputs": [
            {"internalType": "uint8", "name": "plan", "type": "uint8"},
            {"internalType": "uint256", "name": "expiry", "type": "uint256"},
            {"internalType": "bool", "name": "active", "type": "bool"}
        ],
        "stateMutability": "view",
        "type": "function"
    }
]


class BlockchainService:
    """Service to interact with the EmpowerXSubscription smart contract on Flare Coston2."""

    def __init__(self) -> None:
        self.w3 = AsyncWeb3(AsyncHTTPProvider(settings.FLARE_RPC_URL))
        self.contract_address = settings.SUBSCRIPTION_CONTRACT_ADDRESS
        self.abi = self._load_abi()
        self.contract = None

        if self.contract_address and self.contract_address != "0x0000000000000000000000000000000000000000":
            try:
                checksum_address = Web3.to_checksum_address(self.contract_address)
                self.contract = self.w3.eth.contract(address=checksum_address, abi=self.abi)
                logger.info(f"Loaded subscription contract at {checksum_address}")
            except Exception as e:
                logger.error(f"Failed to initialize subscription contract at {self.contract_address}: {e}")

    def _load_abi(self) -> list:
        """Loads contract ABI from the configured file path or returns fallback ABI."""
        if os.path.exists(settings.CONTRACT_ABI_PATH):
            try:
                with open(settings.CONTRACT_ABI_PATH, "r") as f:
                    data = json.load(f)
                    if isinstance(data, dict) and "abi" in data:
                        return data["abi"]
                    elif isinstance(data, list):
                        return data
            except Exception as e:
                logger.warning(
                    f"Failed to load ABI from {settings.CONTRACT_ABI_PATH}: {e}. "
                    "Using fallback ABI."
                )
        else:
            logger.info(f"ABI file not found at {settings.CONTRACT_ABI_PATH}. Using fallback ABI.")
        return FALLBACK_ABI

    async def verify_subscription(self, wallet_address: str | None) -> bool:
        """Verify if a wallet address has an active subscription on-chain.

        If contract is not configured or we are in debug mode, it falls back to
        mock validation.
        """
        if not wallet_address:
            return False

        # Development / Debug mock fallback
        if (not self.contract or self.contract_address == "0x0000000000000000000000000000000000000000") and settings.DEBUG:
            logger.warning(f"[MOCK-BLOCKCHAIN] Verifying subscription for {wallet_address} -> True")
            return True

        if not self.contract:
            logger.error("Subscription contract not configured or initialized.")
            return False

        try:
            checksum_addr = Web3.to_checksum_address(wallet_address)
            is_sub = await self.contract.functions.isSubscribed(checksum_addr).call()
            return bool(is_sub)
        except Web3Exception as e:
            logger.error(f"Web3 error verifying subscription for {wallet_address}: {e}")
            return False
        except Exception as e:
            logger.error(f"Unexpected error verifying subscription for {wallet_address}: {e}")
            return False

    async def get_subscription_details(self, wallet_address: str | None) -> Dict[str, Any]:
        """Fetch full subscription details (plan, expiry, active status) for a wallet address."""
        default_details = {"plan": 0, "expiry": 0, "active": False}
        if not wallet_address:
            return default_details

        # Development / Debug mock fallback
        if (not self.contract or self.contract_address == "0x0000000000000000000000000000000000000000") and settings.DEBUG:
            import time
            return {
                "plan": 1,  # Premium plan tier
                "expiry": int(time.time()) + (30 * 86400),
                "active": True
            }

        if not self.contract:
            return default_details

        try:
            checksum_addr = Web3.to_checksum_address(wallet_address)
            plan, expiry, active = await self.contract.functions.getSubscription(checksum_addr).call()
            return {
                "plan": int(plan),
                "expiry": int(expiry),
                "active": bool(active)
            }
        except Web3Exception as e:
            logger.error(f"Web3 error fetching subscription details for {wallet_address}: {e}")
            return default_details
        except Exception as e:
            logger.error(f"Unexpected error fetching subscription details for {wallet_address}: {e}")
            return default_details

    async def listen_for_subscription_events(self, callback: Callable[[Dict[str, Any]], Any]) -> None:
        """Poll the network for SubscriptionActivated events and trigger the callback."""
        if not self.contract:
            logger.warning("Contract not initialized. Cannot listen for subscription events.")
            return

        logger.info("Starting blockchain subscription event listener...")
        try:
            event_filter = await self.contract.events.SubscriptionActivated.create_filter(fromBlock="latest")
            while True:
                try:
                    events = await event_filter.get_new_entries()
                    for event in events:
                        logger.info(f"Detected subscription event: {event}")
                        await callback(dict(event))
                except Exception as poll_err:
                    logger.error(f"Error polling blockchain events: {poll_err}")
                await asyncio.sleep(10)
        except Exception as e:
            logger.error(f"Failed to create event filter or listen to events: {e}")
