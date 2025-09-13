#!/usr/bin/env node

// Compute accounts you follow that don't follow you back from Instagram export JSON.
// Usage:
//   node script.js [pathToFollowersJson] [pathToFollowingJson]
// Defaults:
//   followers: ./followers_1.json
//   following: ./following.json

const fs = require("fs");
const path = require("path");

function readJson(filePath) {
  try {
    const abs = path.resolve(filePath);
    const raw = fs.readFileSync(abs, "utf8");
    return JSON.parse(raw);
  } catch (err) {
    return null;
  }
}

function normalizeUsername(u) {
  return (u || "").trim().toLowerCase();
}

// Extract [{ username, link }] from followers_1.json
function extractFollowers(data) {
  const out = [];
  if (!Array.isArray(data)) return out;
  for (const item of data) {
    const entry =
      Array.isArray(item?.string_list_data) && item.string_list_data[0]
        ? item.string_list_data[0]
        : null;
    const username = normalizeUsername(entry?.value);
    const link =
      entry?.href ||
      (username ? `https://www.instagram.com/${username}/` : undefined);
    if (username) out.push({ username, link });
  }
  return out;
}

// Extract [{ username, link }] from following.json
function extractFollowing(data) {
  const out = [];
  const arr = Array.isArray(data?.relationships_following)
    ? data.relationships_following
    : [];
  for (const item of arr) {
    const entry =
      Array.isArray(item?.string_list_data) && item.string_list_data[0]
        ? item.string_list_data[0]
        : null;
    const username = normalizeUsername(entry?.value);
    const link =
      entry?.href ||
      (username ? `https://www.instagram.com/${username}/` : undefined);
    if (username) out.push({ username, link });
  }
  return out;
}

function main() {
  const followersPath = process.argv[2] || "./followers_1.json";
  const followingPath = process.argv[3] || "./following.json";

  const followersRaw = readJson(followersPath);
  const followingRaw = readJson(followingPath);

  const followers = extractFollowers(followersRaw || []);
  const following = extractFollowing(followingRaw || {});

  // Build a set of follower usernames for O(1) lookup
  const followerSet = new Set(
    followers.map((x) => normalizeUsername(x.username))
  );

  // Compute who you follow that doesn't follow you back
  const notFollowingMe = [];
  const seen = new Set();
  for (const f of following) {
    const uname = normalizeUsername(f.username);
    if (!uname || seen.has(uname)) continue;
    seen.add(uname);
    if (!followerSet.has(uname)) {
      notFollowingMe.push({
        username: uname,
        link: f.link || `https://www.instagram.com/${uname}/`,
      });
    }
  }

  // Stable sort by username for deterministic output
  notFollowingMe.sort((a, b) => a.username.localeCompare(b.username));

  // Write JSON object with count and results to file
  const outputPath = path.resolve(process.cwd(), "result.json");
  const payload = {
    count: notFollowingMe.length,
    results: notFollowingMe.map((x) => x.username),
  };
  fs.writeFileSync(outputPath, JSON.stringify(payload, null, 2) + "\n", "utf8");
  // Small confirmation message
  console.log(`Wrote ${notFollowingMe.length} entries to ${outputPath}`);
}

if (require.main === module) {
  main();
}
