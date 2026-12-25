const path = require("node:path");

module.exports = {
  presets: [
    ["@babel/preset-env", { targets: { node: "current" } }],
    ["@babel/preset-react", { runtime: "automatic" }],
    "@babel/preset-typescript",
  ],
  plugins: [path.resolve(__dirname, "importMetaEnvPlugin.cjs")],
};
