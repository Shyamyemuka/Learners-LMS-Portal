#!/usr/bin/env node
// Proxy to run pinned supabase binary from tools/supabase/<version>/supabase
const { spawnSync } = require('child_process')
const path = require('path')
const fs = require('fs')

const version = process.env.SUPABASE_CLI_VERSION || 'latest'
const base = path.join(__dirname, '..', 'tools', 'supabase', version)
const binName = process.platform === 'win32' ? 'supabase.exe' : 'supabase'
const binPath = path.join(base, binName)

if (!fs.existsSync(binPath)) {
  console.error(`Pinned supabase binary not found at ${binPath}.\nPlease run: node scripts/install-supabase-cli.js ${version}`)
  process.exit(1)
}

const args = process.argv.slice(2)
const res = spawnSync(binPath, args, { stdio: 'inherit' })
process.exit(res.status)
