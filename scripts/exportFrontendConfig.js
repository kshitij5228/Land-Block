const fs = require("fs");
const path = require("path");

const deployedPath = path.join(__dirname, "..", "deployed-addresses.json");
const deployed = fs.existsSync(deployedPath) ? JSON.parse(fs.readFileSync(deployedPath, "utf8")) : {};

const contracts = ["LandRegistry", "OwnershipNFT", "LandAccessControl", "DisputeResolution"];
const abis = {};

for (const name of contracts) {
  const p = path.join(__dirname, "..", "artifacts", "contracts", name + ".sol", name + ".json");
  if (fs.existsSync(p)) {
    const data = JSON.parse(fs.readFileSync(p, "utf8"));
    abis[name] = data.abi;
  }
}

const outDir = path.join(__dirname, "..", "frontend", "src", "contracts");
fs.mkdirSync(outDir, { recursive: true });

const content = `// Auto-generated contract configuration
export const DEPLOYED_CONFIG = ${JSON.stringify(deployed, null, 2)};

export const CONTRACT_ABIS = ${JSON.stringify(abis, null, 2)};
`;

fs.writeFileSync(path.join(outDir, "contractsConfig.js"), content);
console.log("Generated contractsConfig.js successfully");
