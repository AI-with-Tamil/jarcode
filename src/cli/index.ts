#!/usr/bin/env node

import { runCli } from "./main";

void runCli().then((exitCode) => {
  process.exitCode = exitCode;
});
