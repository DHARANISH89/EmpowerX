/**
 * EmpowerX — Smart Contract Test Suite
 *
 * Tests for EmpowerXSubscription covering:
 *   - Subscription lifecycle (subscribe, renew, expire)
 *   - Plan price and duration updates (owner only)
 *   - Fund withdrawal
 *   - Access control and edge cases
 */

const { expect } = require("chai");
const {
  loadFixture,
  time,
} = require("@nomicfoundation/hardhat-toolbox/network-helpers");
const { ethers } = require("hardhat");

describe("EmpowerXSubscription", function () {
  // -----------------------------------------------------------------------
  // Fixture — deploys a fresh contract for each test
  // -----------------------------------------------------------------------
  async function deployFixture() {
    const [owner, user1, user2] = await ethers.getSigners();

    const EmpowerXSubscription = await ethers.getContractFactory(
      "EmpowerXSubscription"
    );
    const subscription = await EmpowerXSubscription.deploy();

    return { subscription, owner, user1, user2 };
  }

  // -----------------------------------------------------------------------
  // Deployment
  // -----------------------------------------------------------------------
  describe("Deployment", function () {
    it("should set the deployer as owner", async function () {
      const { subscription, owner } = await loadFixture(deployFixture);
      expect(await subscription.owner()).to.equal(owner.address);
    });

    it("should initialize plan configs correctly", async function () {
      const { subscription } = await loadFixture(deployFixture);

      const basic = await subscription.planConfigs(0); // Basic
      expect(basic.price).to.equal(ethers.parseEther("1"));
      expect(basic.duration).to.equal(30 * 24 * 60 * 60); // 30 days

      const premium = await subscription.planConfigs(1); // Premium
      expect(premium.price).to.equal(ethers.parseEther("5"));

      const enterprise = await subscription.planConfigs(2); // Enterprise
      expect(enterprise.price).to.equal(ethers.parseEther("20"));
      expect(enterprise.duration).to.equal(365 * 24 * 60 * 60); // 365 days
    });
  });

  // -----------------------------------------------------------------------
  // Subscription
  // -----------------------------------------------------------------------
  describe("Subscribe", function () {
    it("should allow a user to subscribe to Basic plan", async function () {
      const { subscription, user1 } = await loadFixture(deployFixture);

      await expect(
        subscription.connect(user1).subscribe(0, { value: ethers.parseEther("1") })
      )
        .to.emit(subscription, "SubscriptionActivated")
        .withArgs(user1.address, 0, (expiry) => expiry > 0);

      expect(await subscription.isSubscribed(user1.address)).to.be.true;
    });

    it("should allow a user to subscribe to Premium plan", async function () {
      const { subscription, user1 } = await loadFixture(deployFixture);

      await subscription
        .connect(user1)
        .subscribe(1, { value: ethers.parseEther("5") });

      expect(await subscription.isSubscribed(user1.address)).to.be.true;

      const [plan, expiry, active] = await subscription.getSubscription(
        user1.address
      );
      expect(plan).to.equal(1);
      expect(active).to.be.true;
    });

    it("should reject incorrect payment amount", async function () {
      const { subscription, user1 } = await loadFixture(deployFixture);

      await expect(
        subscription.connect(user1).subscribe(0, { value: ethers.parseEther("0.5") })
      ).to.be.revertedWithCustomError(subscription, "IncorrectPayment");
    });

    it("should reject direct FLR transfers", async function () {
      const { subscription, user1 } = await loadFixture(deployFixture);

      await expect(
        user1.sendTransaction({
          to: await subscription.getAddress(),
          value: ethers.parseEther("1"),
        })
      ).to.be.reverted;
    });
  });

  // -----------------------------------------------------------------------
  // Renewal
  // -----------------------------------------------------------------------
  describe("Renewal", function () {
    it("should extend expiry when renewing an active subscription", async function () {
      const { subscription, user1 } = await loadFixture(deployFixture);

      // Initial subscription
      await subscription
        .connect(user1)
        .subscribe(0, { value: ethers.parseEther("1") });

      const [, expiryBefore] = await subscription.getSubscription(user1.address);

      // Renew
      await subscription
        .connect(user1)
        .subscribe(0, { value: ethers.parseEther("1") });

      const [, expiryAfter] = await subscription.getSubscription(user1.address);

      // Should be extended by 30 days from the first expiry
      const thirtyDays = 30 * 24 * 60 * 60;
      expect(expiryAfter).to.be.closeTo(
        expiryBefore + BigInt(thirtyDays),
        5 // 5 second tolerance
      );
    });

    it("should start from now when renewing an expired subscription", async function () {
      const { subscription, user1 } = await loadFixture(deployFixture);

      // Subscribe
      await subscription
        .connect(user1)
        .subscribe(0, { value: ethers.parseEther("1") });

      // Fast-forward past expiry (31 days)
      await time.increase(31 * 24 * 60 * 60);

      expect(await subscription.isSubscribed(user1.address)).to.be.false;

      // Re-subscribe
      await subscription
        .connect(user1)
        .subscribe(0, { value: ethers.parseEther("1") });

      expect(await subscription.isSubscribed(user1.address)).to.be.true;
    });

    it("should allow upgrading plan on renewal", async function () {
      const { subscription, user1 } = await loadFixture(deployFixture);

      // Subscribe to Basic
      await subscription
        .connect(user1)
        .subscribe(0, { value: ethers.parseEther("1") });

      // Upgrade to Premium
      await subscription
        .connect(user1)
        .subscribe(1, { value: ethers.parseEther("5") });

      const [plan, , active] = await subscription.getSubscription(user1.address);
      expect(plan).to.equal(1); // Premium
      expect(active).to.be.true;
    });
  });

  // -----------------------------------------------------------------------
  // View Functions
  // -----------------------------------------------------------------------
  describe("View Functions", function () {
    it("isSubscribed should return false for non-subscribers", async function () {
      const { subscription, user1 } = await loadFixture(deployFixture);
      expect(await subscription.isSubscribed(user1.address)).to.be.false;
    });

    it("getSubscription should return defaults for non-subscribers", async function () {
      const { subscription, user1 } = await loadFixture(deployFixture);

      const [plan, expiry, active] = await subscription.getSubscription(
        user1.address
      );
      expect(plan).to.equal(0);
      expect(expiry).to.equal(0);
      expect(active).to.be.false;
    });
  });

  // -----------------------------------------------------------------------
  // Owner Functions
  // -----------------------------------------------------------------------
  describe("Owner Functions", function () {
    it("should allow owner to update plan price", async function () {
      const { subscription, owner } = await loadFixture(deployFixture);

      await expect(
        subscription.updatePlanPrice(0, ethers.parseEther("2"))
      )
        .to.emit(subscription, "PlanPriceUpdated")
        .withArgs(0, ethers.parseEther("2"));

      const config = await subscription.planConfigs(0);
      expect(config.price).to.equal(ethers.parseEther("2"));
    });

    it("should reject price update from non-owner", async function () {
      const { subscription, user1 } = await loadFixture(deployFixture);

      await expect(
        subscription.connect(user1).updatePlanPrice(0, ethers.parseEther("2"))
      ).to.be.revertedWithCustomError(subscription, "OwnableUnauthorizedAccount");
    });

    it("should reject zero price", async function () {
      const { subscription } = await loadFixture(deployFixture);

      await expect(
        subscription.updatePlanPrice(0, 0)
      ).to.be.revertedWithCustomError(subscription, "PriceMustBePositive");
    });

    it("should allow owner to update plan duration", async function () {
      const { subscription } = await loadFixture(deployFixture);

      const newDuration = 60 * 24 * 60 * 60; // 60 days
      await subscription.updatePlanDuration(0, newDuration);

      const config = await subscription.planConfigs(0);
      expect(config.duration).to.equal(newDuration);
    });

    it("should reject zero duration", async function () {
      const { subscription } = await loadFixture(deployFixture);

      await expect(
        subscription.updatePlanDuration(0, 0)
      ).to.be.revertedWithCustomError(subscription, "DurationMustBePositive");
    });
  });

  // -----------------------------------------------------------------------
  // Withdrawal
  // -----------------------------------------------------------------------
  describe("Withdrawal", function () {
    it("should allow owner to withdraw funds", async function () {
      const { subscription, owner, user1 } = await loadFixture(deployFixture);

      // User subscribes — contract receives 1 FLR
      await subscription
        .connect(user1)
        .subscribe(0, { value: ethers.parseEther("1") });

      expect(await subscription.getContractBalance()).to.equal(
        ethers.parseEther("1")
      );

      const balanceBefore = await ethers.provider.getBalance(owner.address);

      await expect(subscription.withdraw())
        .to.emit(subscription, "FundsWithdrawn")
        .withArgs(owner.address, ethers.parseEther("1"));

      const balanceAfter = await ethers.provider.getBalance(owner.address);
      // Owner should have received ~1 FLR (minus gas)
      expect(balanceAfter).to.be.greaterThan(balanceBefore);
    });

    it("should reject withdrawal when no funds", async function () {
      const { subscription } = await loadFixture(deployFixture);

      await expect(subscription.withdraw()).to.be.revertedWithCustomError(
        subscription,
        "NoFundsToWithdraw"
      );
    });

    it("should reject withdrawal from non-owner", async function () {
      const { subscription, user1 } = await loadFixture(deployFixture);

      await expect(
        subscription.connect(user1).withdraw()
      ).to.be.revertedWithCustomError(subscription, "OwnableUnauthorizedAccount");
    });
  });
});
