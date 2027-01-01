/* eslint-disable @typescript-eslint/no-require-imports */

if (process.argv[2] === "money") process.env.NODE_ENV = "production";
const Module = require("node:module");
const path = require("node:path");

const originalResolveFilename = Module._resolveFilename;

Module._resolveFilename = function resolveFilename(request, parent, isMain, options) {
  if (typeof request === "string" && request.startsWith("@/")) {
    request = path.join(process.cwd(), "src", request.slice(2));
  }

  return originalResolveFilename.call(this, request, parent, isMain, options);
};

require("ts-node").register({
  transpileOnly: true,
  compilerOptions: {
    module: "commonjs",
    moduleResolution: "node",
    esModuleInterop: true,
  },
});

if (process.argv[2] === "replica") require("./replica.ts");
else require(process.argv[2] === "money" ? "./money.ts" : "./workflows.ts");
