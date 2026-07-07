// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title EmpowerXSubscription
 * @author EmpowerX Team
 * @notice Manages subscription plans for the EmpowerX accessibility platform
 *         on the Flare Network. Users pay in native FLR to subscribe.
 * @dev Inherits OpenZeppelin Ownable for admin controls and ReentrancyGuard
 *      to protect against reentrancy on payment functions.
 */
contract EmpowerXSubscription is Ownable, ReentrancyGuard {
    // =========================================================================
    // Types
    // =========================================================================

    /// @notice Available subscription plan tiers.
    enum Plan {
        Basic,      // 0
        Premium,    // 1
        Enterprise  // 2
    }

    /// @notice Stores a user's subscription details.
    struct SubscriptionInfo {
        Plan plan;
        uint256 expiry;       // Unix timestamp when the subscription expires
        bool hasSubscribed;   // True if the user has ever subscribed
    }

    /// @notice Configuration for a subscription plan.
    struct PlanConfig {
        uint256 price;     // Price in wei (FLR)
        uint256 duration;  // Duration in seconds
    }

    // =========================================================================
    // State
    // =========================================================================

    /// @notice Mapping of plan tier → plan configuration (price + duration).
    mapping(Plan => PlanConfig) public planConfigs;

    /// @notice Mapping of user address → subscription info.
    mapping(address => SubscriptionInfo) private _subscriptions;

    // =========================================================================
    // Events
    // =========================================================================

    /// @notice Emitted when a user subscribes or renews a subscription.
    /// @param user     The subscriber's address.
    /// @param plan     The plan tier (0=Basic, 1=Premium, 2=Enterprise).
    /// @param expiry   The new expiration timestamp.
    event SubscriptionActivated(
        address indexed user,
        uint8 plan,
        uint256 expiry
    );

    /// @notice Emitted when the owner updates a plan's price.
    /// @param plan     The plan tier that was updated.
    /// @param newPrice The new price in wei.
    event PlanPriceUpdated(uint8 plan, uint256 newPrice);

    /// @notice Emitted when the owner updates a plan's duration.
    /// @param plan        The plan tier that was updated.
    /// @param newDuration The new duration in seconds.
    event PlanDurationUpdated(uint8 plan, uint256 newDuration);

    /// @notice Emitted when the owner withdraws contract funds.
    /// @param to     The recipient address.
    /// @param amount The amount withdrawn in wei.
    event FundsWithdrawn(address indexed to, uint256 amount);

    // =========================================================================
    // Errors
    // =========================================================================

    /// @notice Thrown when the sent FLR value doesn't match the plan price.
    error IncorrectPayment(uint256 expected, uint256 received);

    /// @notice Thrown when an invalid plan is specified.
    error InvalidPlan();

    /// @notice Thrown when there are no funds to withdraw.
    error NoFundsToWithdraw();

    /// @notice Thrown when a price of zero is set.
    error PriceMustBePositive();

    /// @notice Thrown when a duration of zero is set.
    error DurationMustBePositive();

    // =========================================================================
    // Constructor
    // =========================================================================

    /**
     * @notice Initializes the contract with default plan prices and durations.
     * @dev Default prices are set for the Coston2 testnet (low FLR values).
     *      Adjust for mainnet deployment.
     *
     *      Basic:      1 FLR   / 30 days
     *      Premium:    5 FLR   / 30 days
     *      Enterprise: 20 FLR  / 365 days
     */
    constructor() Ownable(msg.sender) {
        // Basic: 1 FLR, 30 days
        planConfigs[Plan.Basic] = PlanConfig({
            price: 1 ether,
            duration: 30 days
        });

        // Premium: 5 FLR, 30 days
        planConfigs[Plan.Premium] = PlanConfig({
            price: 5 ether,
            duration: 30 days
        });

        // Enterprise: 20 FLR, 365 days
        planConfigs[Plan.Enterprise] = PlanConfig({
            price: 20 ether,
            duration: 365 days
        });
    }

    // =========================================================================
    // External Functions
    // =========================================================================

    /**
     * @notice Subscribe to a plan or renew an existing subscription.
     * @dev If the user has an active subscription, the new duration is added
     *      to the current expiry (extending the subscription). If expired or
     *      no prior subscription, starts from block.timestamp.
     * @param _plan The plan tier to subscribe to.
     */
    function subscribe(Plan _plan) external payable nonReentrant {
        PlanConfig memory config = planConfigs[_plan];

        if (config.price == 0) {
            revert InvalidPlan();
        }
        if (msg.value != config.price) {
            revert IncorrectPayment(config.price, msg.value);
        }

        SubscriptionInfo storage sub = _subscriptions[msg.sender];

        uint256 startTime;
        if (sub.hasSubscribed && sub.expiry > block.timestamp) {
            // Active subscription — extend from current expiry
            startTime = sub.expiry;
        } else {
            // New or expired subscription — start from now
            startTime = block.timestamp;
        }

        uint256 newExpiry = startTime + config.duration;

        sub.plan = _plan;
        sub.expiry = newExpiry;
        sub.hasSubscribed = true;

        emit SubscriptionActivated(msg.sender, uint8(_plan), newExpiry);
    }

    /**
     * @notice Check if an address has an active subscription.
     * @param _user The address to check.
     * @return True if the user has an active (non-expired) subscription.
     */
    function isSubscribed(address _user) external view returns (bool) {
        SubscriptionInfo memory sub = _subscriptions[_user];
        return sub.hasSubscribed && sub.expiry > block.timestamp;
    }

    /**
     * @notice Get the subscription details for an address.
     * @param _user The address to query.
     * @return plan     The subscription plan tier.
     * @return expiry   The expiration timestamp.
     * @return active   Whether the subscription is currently active.
     */
    function getSubscription(
        address _user
    ) external view returns (Plan plan, uint256 expiry, bool active) {
        SubscriptionInfo memory sub = _subscriptions[_user];
        return (
            sub.plan,
            sub.expiry,
            sub.hasSubscribed && sub.expiry > block.timestamp
        );
    }

    // =========================================================================
    // Owner-Only Functions
    // =========================================================================

    /**
     * @notice Update the price for a subscription plan.
     * @param _plan  The plan tier to update.
     * @param _price The new price in wei. Must be > 0.
     */
    function updatePlanPrice(Plan _plan, uint256 _price) external onlyOwner {
        if (_price == 0) {
            revert PriceMustBePositive();
        }
        planConfigs[_plan].price = _price;
        emit PlanPriceUpdated(uint8(_plan), _price);
    }

    /**
     * @notice Update the duration for a subscription plan.
     * @param _plan     The plan tier to update.
     * @param _duration The new duration in seconds. Must be > 0.
     */
    function updatePlanDuration(
        Plan _plan,
        uint256 _duration
    ) external onlyOwner {
        if (_duration == 0) {
            revert DurationMustBePositive();
        }
        planConfigs[_plan].duration = _duration;
        emit PlanDurationUpdated(uint8(_plan), _duration);
    }

    /**
     * @notice Withdraw all contract funds to the owner.
     * @dev Uses call instead of transfer for compatibility with all wallets.
     */
    function withdraw() external onlyOwner nonReentrant {
        uint256 balance = address(this).balance;
        if (balance == 0) {
            revert NoFundsToWithdraw();
        }

        (bool success, ) = payable(owner()).call{value: balance}("");
        require(success, "Withdrawal failed");

        emit FundsWithdrawn(owner(), balance);
    }

    /**
     * @notice Get the contract's current FLR balance.
     * @return The balance in wei.
     */
    function getContractBalance() external view returns (uint256) {
        return address(this).balance;
    }

    // =========================================================================
    // Receive / Fallback
    // =========================================================================

    /// @notice Reject direct FLR transfers without calling subscribe().
    receive() external payable {
        revert("Use subscribe() to send FLR");
    }
}
