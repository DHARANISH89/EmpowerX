/**
 * EmpowerX — Contract Deployment Script
 *
 * Deploys EmpowerXSubscription to the configured network and saves
 * the deployment address + ABI to the deployments/ directory.
 *
 * Usage:
 *   npx hardhat run scripts/deploy.js --network coston2
 *   npx hardhat run scripts/deploy.js --network localhost
 */

const hre = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  const [deployer] = await hre.ethers.getSigners();
  const network = hre.network.name;

  console.log("=".repeat(60));
  console.log("EmpowerX Subscription — Contract Deployment");
  console.log("=".repeat(60));
  console.log(`Network:  ${network}`);
  console.log(`Deployer: ${deployer.address}`);

  const balance = await hre.ethers.provider.getBalance(deployer.address);
  console.log(`Balance:  ${hre.ethers.formatEther(balance)} FLR`);
  console.log("-".repeat(60));

  // Deploy contract
  console.log("\n📦 Deploying EmpowerXSubscription...");
  const EmpowerXSubscription = await hre.ethers.getContractFactory(
    "EmpowerXSubscription"
  );
  const subscription = await EmpowerXSubscription.deploy();
  await subscription.waitForDeployment();

  const contractAddress = await subscription.getAddress();
  console.log(`✅ Deployed to: ${contractAddress}`);

  // Verify plan configs
  console.log("\n📋 Plan Configurations:");
  const plans = ["Basic", "Premium", "Enterprise"];
  for (let i = 0; i < plans.length; i++) {
    const config = await subscription.planConfigs(i);
    console.log(
      `   ${plans[i]}: ${hre.ethers.formatEther(config.price)} FLR, ` +
        `${Number(config.duration) / 86400} days`
    );
  }

  // Save deployment info
  const deploymentsDir = path.join(__dirname, "..", "deployments");
  if (!fs.existsSync(deploymentsDir)) {
    fs.mkdirSync(deploymentsDir, { recursive: true });
  }

  // Save contract address
  const deploymentInfo = {
    network: network,
    chainId: hre.network.config.chainId || 31337,
    contractAddress: contractAddress,
    deployer: deployer.address,
    deployedAt: new Date().toISOString(),
    transactionHash: subscription.deploymentTransaction()?.hash || "N/A",
  };

  const infoPath = path.join(deploymentsDir, `${network}.json`);
  fs.writeFileSync(infoPath, JSON.stringify(deploymentInfo, null, 2));
  console.log(`\n💾 Deployment info saved to: ${infoPath}`);

  // Save ABI for backend integration
  const artifact = await hre.artifacts.readArtifact("EmpowerXSubscription");
  const abiPath = path.join(deploymentsDir, "EmpowerXSubscription.json");
  fs.writeFileSync(
    abiPath,
    JSON.stringify(
      {
        contractName: "EmpowerXSubscription",
        address: contractAddress,
        abi: artifact.abi,
      },
      null,
      2
    )
  );
  console.log(`💾 ABI saved to: ${abiPath}`);

  console.log("\n" + "=".repeat(60));
  console.log("Deployment complete!");
  console.log("=".repeat(60));
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("❌ Deployment failed:", error);
    process.exit(1);
  });
