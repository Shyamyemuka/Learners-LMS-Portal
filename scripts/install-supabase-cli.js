#!/usr/bin/env node
/*
 * Simple installer for Supabase CLI releases.
 * Usage: node scripts/install-supabase-cli.js <version>
 * Example: node scripts/install-supabase-cli.js 1.77.0
 * This will download a release from GitHub releases into ./tools/supabase/<version>/
 * NOTE: Asset names and archive formats vary per release and OS. This script attempts
 * common patterns. If extraction fails on your machine, install the CLI manually.
 */

const https = require('https')
const fs = require('fs')
const { execSync } = require('child_process')
const path = require('path')

function platformName() {
  const p = process.platform
  if (p === 'win32') return 'windows'
  if (p === 'darwin') return 'macos'
  return 'linux'
}

function archName() {
  const a = process.arch
  if (a === 'x64') return 'x86_64'
  if (a === 'arm64') return 'arm64'
  return a
}

const version = process.argv[2] || process.env.SUPABASE_CLI_VERSION
if (!version) {
  console.error('Usage: node scripts/install-supabase-cli.js <version>')
  process.exit(1)
}

const plat = platformName()
const arch = archName()
const destDir = path.join(__dirname, '..', 'tools', 'supabase', version)
fs.mkdirSync(destDir, { recursive: true })

// Common asset naming patterns:
// - supabase_<platform>_<arch>.tar.gz (linux/macos)
// - supabase_<version>_windows_x86_64.zip (windows)
// We'll try multiple candidate names.

const candidates = []
if (plat === 'windows') {
  candidates.push(`supabase_${version}_windows_x86_64.zip`)
  candidates.push(`supabase_${version}_windows_${arch}.zip`)
} else if (plat === 'macos') {
  candidates.push(`supabase_${version}_macos_${arch}.tar.gz`)
  candidates.push(`supabase_${version}_macos_${arch}.tgz`)
  candidates.push(`supabase_${version}_macos_x86_64.tar.gz`)
} else {
  candidates.push(`supabase_${version}_linux_${arch}.tar.gz`)
  candidates.push(`supabase_${version}_linux_x86_64.tar.gz`)
}

const owner = 'supabase'
const repo = 'cli'

async function tryDownload(name) {
  const url = `https://github.com/${owner}/${repo}/releases/download/v${version}/${name}`
  const outPath = path.join(destDir, name)
  console.log('Trying', url)
  return new Promise((resolve, reject) => {
    const req = https.get(url, (res) => {
      if (res.statusCode === 200) {
        const file = fs.createWriteStream(outPath)
        res.pipe(file)
        file.on('finish', () => file.close(() => resolve(outPath)))
      } else {
        res.resume()
        reject(new Error(`HTTP ${res.statusCode}`))
      }
    })
    req.on('error', reject)
  })
}

(async () => {
  let downloaded = null
  for (const name of candidates) {
    try {
      downloaded = await tryDownload(name)
      console.log('Downloaded', downloaded)
      break
    } catch (err) {
      // try next
    }
  }

  if (!downloaded) {
    console.error('Failed to download any candidate asset.\nPlease install the supabase CLI manually or adjust the installer script.')
    process.exit(1)
  }

  // Extract
  try {
    if (downloaded.endsWith('.zip')) {
      console.log('Extracting zip...')
      execSync(`powershell -NoProfile -Command "Expand-Archive -Path '${downloaded}' -DestinationPath '${destDir}'"`, { stdio: 'inherit' })
    } else if (downloaded.endsWith('.tar.gz') || downloaded.endsWith('.tgz')) {
      console.log('Extracting tar.gz...')
      execSync(`tar -xzf "${downloaded}" -C "${destDir}"`, { stdio: 'inherit' })
    }

    // Find binary
    const files = fs.readdirSync(destDir)
    let binPath = null
    for (const f of files) {
      const candidate = path.join(destDir, f)
      if (fs.statSync(candidate).isFile()) {
        // heuristics: name contains 'supabase' or 'supabase.exe'
        if (f.toLowerCase().includes('supabase')) {
          binPath = candidate
          break
        }
      } else if (fs.statSync(candidate).isDirectory()) {
        // look inside
        const inner = fs.readdirSync(candidate)
        for (const g of inner) {
          if (g.toLowerCase().includes('supabase')) {
            binPath = path.join(candidate, g)
            break
          }
        }
        if (binPath) break
      }
    }

    if (!binPath) {
      console.error('Could not find the supabase binary after extraction. Please inspect', destDir)
      process.exit(1)
    }

    // Move/rename to tools/supabase/<version>/supabase(.exe)
    const finalName = process.platform === 'win32' ? 'supabase.exe' : 'supabase'
    const finalPath = path.join(destDir, finalName)
    fs.copyFileSync(binPath, finalPath)
    fs.chmodSync(finalPath, 0o755)

    console.log('Supabase CLI installed at', finalPath)
    console.log('Run e.g. npm run db:status to use the pinned CLI (after installation)')
  } catch (err) {
    console.error('Extraction failed:', err)
    process.exit(1)
  }
})()
