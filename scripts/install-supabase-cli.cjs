#!/usr/bin/env node
/*
 * Simple installer for Supabase CLI releases (CommonJS version).
 * Usage: node scripts/install-supabase-cli.cjs <version>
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
  console.error('Usage: node scripts/install-supabase-cli.cjs <version>')
  process.exit(1)
}

const plat = platformName()
const arch = archName()
const destDir = path.join(__dirname, '..', 'tools', 'supabase', version)
fs.mkdirSync(destDir, { recursive: true })

const owner = 'supabase'
const repo = 'cli'

function fetchReleaseInfo(versionTag) {
  const options = {
    hostname: 'api.github.com',
    path: versionTag === 'latest' 
      ? `/repos/${owner}/${repo}/releases/latest` 
      : `/repos/${owner}/${repo}/releases/tags/v${versionTag}`,
    headers: { 'User-Agent': 'supabase-cli-installer' },
  }
  return new Promise((resolve, reject) => {
    https.get(options, (res) => {
      // Follow redirect for 'latest'
      if (res.statusCode === 302) {
        const newUrl = new URL(res.headers.location)
        const newOptions = {
          hostname: newUrl.hostname,
          path: newUrl.pathname,
          headers: { 'User-Agent': 'supabase-cli-installer' },
        }
        https.get(newOptions, (res2) => {
          let data = ''
          res2.on('data', (chunk) => (data += chunk))
          res2.on('end', () => {
            if (res2.statusCode === 200) {
              try {
                resolve(JSON.parse(data))
              } catch (err) {
                reject(err)
              }
            } else {
              reject(new Error(`GitHub API returned ${res2.statusCode}`))
            }
          })
        }).on('error', reject)
        return
      }

      let data = ''
      res.on('data', (chunk) => (data += chunk))
      res.on('end', () => {
        if (res.statusCode === 200) {
          try {
            resolve(JSON.parse(data))
          } catch (err) {
            reject(err)
          }
        } else {
          reject(new Error(`GitHub API returned ${res.statusCode}`))
        }
      })
    }).on('error', reject)
  })
}

function downloadUrl(url, outName) {
  const outPath = path.join(destDir, outName)
  console.log('Downloading', url)
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(outPath)
    https.get(url, (res) => {
      if (res.statusCode === 302) {
        const newUrl = res.headers.location
        https.get(newUrl, (res2) => {
          if (res2.statusCode === 200) {
            res2.pipe(file)
            file.on('finish', () => file.close(() => resolve(outPath)))
          } else {
            res2.resume()
            reject(new Error(`HTTP ${res2.statusCode}`))
          }
        }).on('error', reject)
        return
      }
      if (res.statusCode === 200) {
        res.pipe(file)
        file.on('finish', () => file.close(() => resolve(outPath)))
      } else {
        res.resume()
        reject(new Error(`HTTP ${res.statusCode}`))
      }
    }).on('error', (err) => reject(err))
  })
}

(async () => {
  let release
  try {
    release = await fetchReleaseInfo(version)
  } catch (err) {
    console.error('Failed to fetch release info from GitHub API:', err.message)
    process.exit(1)
  }

  const assets = release.assets || []
  const platformKeywords = []
  if (plat === 'windows') platformKeywords.push('windows', 'win')
  if (plat === 'macos') platformKeywords.push('mac', 'macos', 'darwin')
  if (plat === 'linux') platformKeywords.push('linux')

  // prefer arch-specific then fallback
  let chosen = null
  for (const asset of assets) {
    const name = asset.name.toLowerCase()
    if (platformKeywords.some((k) => name.includes(k)) && name.includes(arch)) {
      chosen = asset
      break
    }
  }
  if (!chosen) {
    for (const asset of assets) {
      const name = asset.name.toLowerCase()
      if (platformKeywords.some((k) => name.includes(k))) {
        chosen = asset
        break
      }
    }
  }

  if (!chosen) {
    console.error('No release asset matched this platform/arch. Available assets:')
    console.error(assets.map((a) => a.name).join('\n'))
    process.exit(1)
  }

  let downloaded = null
  try {
    downloaded = await downloadUrl(chosen.browser_download_url, chosen.name)
    console.log('Downloaded', downloaded)
  } catch (err) {
    console.error('Failed to download asset:', err.message)
    process.exit(1)
  }

  try {
    if (downloaded.endsWith('.zip')) {
      console.log('Extracting zip...')
      execSync(`powershell -NoProfile -Command "Expand-Archive -Path '${downloaded}' -DestinationPath '${destDir}'"`, { stdio: 'inherit' })
    } else if (downloaded.endsWith('.tar.gz') || downloaded.endsWith('.tgz')) {
      console.log('Extracting tar.gz...')
      execSync(`tar -xzf "${downloaded}" -C "${destDir}"`, { stdio: 'inherit' })
    }

    const files = fs.readdirSync(destDir)
    let binPath = null
    for (const f of files) {
      const candidate = path.join(destDir, f)
      if (fs.statSync(candidate).isFile()) {
        if (f.toLowerCase().includes('supabase')) {
          binPath = candidate
          break
        }
      } else if (fs.statSync(candidate).isDirectory()) {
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
