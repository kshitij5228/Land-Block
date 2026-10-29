const { ethers } = require("hardhat");
const fs = require("fs");
const path = require("path");

async function main() {
  console.log("==================================================");
  console.log("   🚀 Deploying Blockchain Land Registry System   ");
  console.log("==================================================");

  const [deployer, registrarAccount, inspectorAccount] = await ethers.getSigners();
  console.log(`Deployer Account:  ${deployer.address}`);
  console.log(`Deployer Balance:  ${ethers.formatEther(await ethers.provider.getBalance(deployer.address))} ETH\n`);

  // 1. Deploy LandAccessControl
  console.log("1. Deploying LandAccessControl...");
  const LandAccessControl = await ethers.getContractFactory("LandAccessControl");
  const accessControl = await LandAccessControl.deploy(deployer.address);
  await accessControl.waitForDeployment();
  const accessControlAddress = await accessControl.getAddress();
  console.log(`   ✅ LandAccessControl deployed at: ${accessControlAddress}`);

  // 2. Deploy OwnershipNFT
  console.log("2. Deploying OwnershipNFT...");
  const OwnershipNFT = await ethers.getContractFactory("OwnershipNFT");
  const ownershipNFT = await OwnershipNFT.deploy(deployer.address);
  await ownershipNFT.waitForDeployment();
  const ownershipNFTAddress = await ownershipNFT.getAddress();
  console.log(`   ✅ OwnershipNFT deployed at: ${ownershipNFTAddress}`);

  // 3. Deploy LandRegistry
  console.log("3. Deploying LandRegistry...");
  const LandRegistry = await ethers.getContractFactory("LandRegistry");
  const landRegistry = await LandRegistry.deploy(accessControlAddress, ownershipNFTAddress);
  await landRegistry.waitForDeployment();
  const landRegistryAddress = await landRegistry.getAddress();
  console.log(`   ✅ LandRegistry deployed at: ${landRegistryAddress}`);

  // 4. Deploy DisputeResolution
  console.log("4. Deploying DisputeResolution...");
  const DisputeResolution = await ethers.getContractFactory("DisputeResolution");
  const disputeResolution = await DisputeResolution.deploy(accessControlAddress);
  await disputeResolution.waitForDeployment();
  const disputeResolutionAddress = await disputeResolution.getAddress();
  console.log(`   ✅ DisputeResolution deployed at: ${disputeResolutionAddress}`);

  // 5. Connect and Link Contracts
  console.log("\n5. Wiring contract permissions & cross-references...");

  // Grant LandRegistry permission to mint/transfer Title NFTs
  const tx1 = await ownershipNFT.setLandRegistryContract(landRegistryAddress);
  await tx1.wait();
  console.log("   🔗 OwnershipNFT authorized LandRegistry as controller");

  // Link DisputeResolution to LandRegistry
  const tx2 = await disputeResolution.setLandRegistry(landRegistryAddress);
  await tx2.wait();
  console.log("   🔗 DisputeResolution linked to LandRegistry");

  // Link LandRegistry to DisputeResolution
  const tx3 = await landRegistry.setDisputeResolutionContract(disputeResolutionAddress);
  await tx3.wait();
  console.log("   🔗 LandRegistry linked to DisputeResolution");

  // If a secondary registrar account is provided, grant registrar role
  const registrarToAssign = process.env.REGISTRAR_ADDRESS || (registrarAccount ? registrarAccount.address : deployer.address);
  const tx4 = await accessControl.addRegistrar(registrarToAssign);
  await tx4.wait();
  console.log(`   🏛️  Granted REGISTRAR_ROLE to: ${registrarToAssign}`);

  if (inspectorAccount) {
    const tx5 = await accessControl.addInspector(inspectorAccount.address);
    await tx5.wait();
    console.log(`   🔍 Granted INSPECTOR_ROLE to: ${inspectorAccount.address}`);
  }

  // 6. Save deployment info for Frontend and Backend
  const deploymentData = {
    network: (await ethers.provider.getNetwork()).name,
    chainId: Number((await ethers.provider.getNetwork()).chainId),
    deployedAt: new Date().toISOString(),
    contracts: {
      LandAccessControl: accessControlAddress,
      OwnershipNFT: ownershipNFTAddress,
      LandRegistry: landRegistryAddress,
      DisputeResolution: disputeResolutionAddress,
    },
    officialAccounts: {
      admin: deployer.address,
      registrar: registrarToAssign,
    },
  };

  const outputPath = path.join(__dirname, "..", "deployed-addresses.json");
  fs.writeFileSync(outputPath, JSON.stringify(deploymentData, null, 2));
  console.log(`\n💾 Saved deployment details to: ${outputPath}`);

  console.log("\n==================================================");
  console.log("   ✨ All contracts deployed and wired successfully!");
  console.log("==================================================");

  return deploymentData;
}

if (require.main === module) {
  main()
    .then(() => process.exit(0))
    .catch((error) => {
      console.error(error);
      process.exit(1);
    });
}

module.exports = main;
