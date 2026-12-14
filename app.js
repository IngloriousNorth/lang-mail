/**
 * Set of articles, prepositions, and stop words to strip from the final output
 */
const STOP_WORDS = new Set([
  'a', 'an', 'the', 'that', 'there', 'what', 'who', 'where', 'why', 'when', 'how', 'is', 'and', 'or', 'not', 'it',
  'about', 'above', 'across', 'after', 'at', 'behind', 'below', 'beside',
  'between', 'by', 'concerning', 'considering', 'despite', 'down', 'during',
  'for', 'from', 'in', 'inside', 'into', 'like', 'near', 'of', 'off', 'on', 'onto',
  'out', 'over', 'past', 'to', 'toward', 'towards', 'under',
  'until', 'up', 'upon', 'with', 'without'
]);

/**
 * Computes a PIE-only cognate match score on a 1.0 - 10.0 decimal scale
 * (returns 0.0 when no content words are evaluated or matched).
 * Strictly uses PIE_DICTIONARY and ignores LATIN_DICTIONARY / 'both' mode.
 */
function scorePieOnlyOneToTen(rawText, threshold = 0.8) {
  if (!rawText || typeof PIE_DICTIONARY === 'undefined') {
    return {
      score: 0.0,
      coverage10: 0.0,
      strength10: 0.0,
      matched: 0,
      total: 0
    };
  }

  const pieKeys = Object.keys(PIE_DICTIONARY);
  if (pieKeys.length === 0) {
    return {
      score: 0.0,
      coverage10: 0.0,
      strength10: 0.0,
      matched: 0,
      total: 0
    };
  }

  const contentWords = (rawText.match(/[a-zA-Z0-9']+/g) || [])
    .map((w) => w.toLowerCase())
    .filter((w) => !STOP_WORDS.has(w) && /[a-zA-Z]/.test(w));

  if (contentWords.length === 0) {
    return {
      score: 0.0,
      coverage10: 0.0,
      strength10: 0.0,
      matched: 0,
      total: 0
    };
  }

  let matched = 0;
  let similaritySum = 0;

  for (const word of contentWords) {
    const stem = getStem(word);
    let bestPieSim = 0;

    for (let i = 0; i < pieKeys.length; i++) {
      const key = pieKeys[i];
      let sim = jaroWinkler(word, key);

      if (sim < threshold && word.length > 4) {
        sim = Math.max(sim, jaroWinkler(stem, key));
      }

      if (sim > bestPieSim) {
        bestPieSim = sim;
      }
    }

    if (bestPieSim >= threshold) {
      matched++;
      similaritySum += bestPieSim;
    }
  }

  if (matched === 0) {
    return {
      score: 0.0,
      coverage10: 0.0,
      strength10: 0.0,
      matched: 0,
      total: contentWords.length
    };
  }

  const coverage10 = (matched / contentWords.length) * 10;
  const strength10 = (similaritySum / matched) * 10;
  const composite10 = Math.min(10, Math.max(1, coverage10 * 0.7 + strength10 * 0.3));

  return {
    score: Number(composite10.toFixed(1)),
    coverage10: Number(coverage10.toFixed(1)),
    strength10: Number(strength10.toFixed(1)),
    matched,
    total: contentWords.length
  };
}

/**
 * Computes the average similarity score across matched words.
 * Uses `spreadExponent` (e.g., 2) to spread out clustered high Jaro-Winkler values.
 */
function computeMatchedWordsAverage(matchRecords, spreadExponent = 2) {
  if (!Array.isArray(matchRecords) || matchRecords.length === 0) {
    return {
      rawAverage: 0,
      spreadAverage: 0,
      matchedCount: 0
    };
  }

  let rawSum = 0;
  let spreadSum = 0;

  for (const rec of matchRecords) {
    const s = rec.score;
    rawSum += s;
    spreadSum += Math.pow(s, spreadExponent);
  }

  const count = matchRecords.length;
  return {
    rawAverage: Number((rawSum / count).toFixed(3)),
    spreadAverage: Number((spreadSum / count).toFixed(3)),
    matchedCount: count
  };
}

function jaroDistance(s1, s2) {
  if (s1 === s2) return 1.0;
  const len1 = s1.length;
  const len2 = s2.length;
  if (len1 === 0 || len2 === 0) return 0.0;

  const matchDistance = Math.floor(Math.max(len1, len2) / 2) - 1;
  const s1Matches = new Array(len1).fill(false);
  const s2Matches = new Array(len2).fill(false);

  let matches = 0;
  let transpositions = 0;

  for (let i = 0; i < len1; i++) {
    const start = Math.max(0, i - matchDistance);
    const end = Math.min(i + matchDistance + 1, len2);

    for (let j = start; j < end; j++) {
      if (s2Matches[j] || s1[i] !== s2[j]) continue;
      s1Matches[i] = true;
      s2Matches[j] = true;
      matches++;
      break;
    }
  }

  if (matches === 0) return 0.0;

  let k = 0;
  for (let i = 0; i < len1; i++) {
    if (!s1Matches[i]) continue;
    while (!s2Matches[k]) k++;
    if (s1[i] !== s2[k]) transpositions++;
    k++;
  }

  return ((matches / len1) + (matches / len2) + ((matches - (transpositions / 2)) / matches)) / 3.0;
}

function jaroWinkler(s1, s2, p = 0.1) {
  const jaroScore = jaroDistance(s1, s2);
  if (jaroScore < 0.7) return jaroScore;

  let prefixLength = 0;
  const maxPrefix = 4;

  for (let i = 0; i < Math.min(s1.length, s2.length, maxPrefix); i++) {
    if (s1[i] === s2[i]) {
      prefixLength++;
    } else {
      break;
    }
  }

  return jaroScore + (prefixLength * p * (1 - jaroScore));
}

function getStem(word) {
  if (typeof stemmer === 'function') return stemmer(word);
  if (typeof PorterStemmer !== 'undefined' && typeof PorterStemmer.stem === 'function') return PorterStemmer.stem(word);
  if (typeof PorterStemmer1980 !== 'undefined' && typeof PorterStemmer1980.stem === 'function') return PorterStemmer1980.stem(word);
  return word;
}

/**
 * Converts a hex string (e.g., "eae187...") into an array of numbers.
 */
function parseQrnHex(qrnHex, chunkBytes = 1) {
  if (typeof qrnHex !== 'string' || qrnHex.length === 0) return [];

  const charsPerChunk = chunkBytes * 2;
  const values = [];

  for (let i = 0; i + charsPerChunk <= qrnHex.length; i += charsPerChunk) {
    const slice = qrnHex.slice(i, i + charsPerChunk);
    const num = parseInt(slice, 16);
    if (!Number.isNaN(num)) {
      values.push(num);
    }
  }

  return values;
}

/**
 * Query /api/proxy with a length parameter to fetch a batch of QRNG numbers at once
 */
async function fetchBatchModNumbers(count = 10, chunkBytes = 1) {
  const byteLength = Math.max(1, count * chunkBytes);

  try {
    const response = await fetch(`/api/proxy?length=${byteLength}`);
    if (!response.ok) {
      throw new Error(`Proxy request failed with status ${response.status}`);
    }

    const data = await response.json();

    if (typeof data.qrn === 'string') {
      const parsed = parseQrnHex(data.qrn, chunkBytes);
      if (parsed.length > 0) return parsed;
    }

    if (Array.isArray(data.numbers) && data.numbers.length > 0) {
      return data.numbers;
    }
    if (typeof data.number === 'number') {
      return [data.number];
    }

    return Array.from({ length: count }, () => Math.floor(Math.random() * 10000));
  } catch (err) {
    console.warn('Batch endpoint fetch failed, defaulting to random numbers:', err);
    return Array.from({ length: count }, () => Math.floor(Math.random() * 10000));
  }
}

/**
 * Returns matching entries with their key, value, and similarity score >= threshold
 */
function findAllMatchesWithScores(word, stem, dictionary, threshold) {
  if (!dictionary) return [];

  const keys = Object.keys(dictionary);
  const matches = [];

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    let score = jaroWinkler(word, key);

    if (score < threshold && word.length > 4) {
      const stemScore = jaroWinkler(stem, key);
      score = Math.max(score, stemScore);
    }

    if (score >= threshold) {
      matches.push({
        key,
        value: dictionary[key],
        score
      });
    }
  }

  return matches;
}

/**
 * Feature 1 & 2: Similarity-weighted quantum selection with temporal momentum:
 * Builds a weighted pool (weight = score^2) and indexes via |QRNG + prevEntropy| % pool.length
 */
function quantumSelectWeighted(candidates, qrngValue, prevEntropy = 0) {
  if (!candidates || candidates.length === 0) return null;

  const weightedPool = [];
  for (const item of candidates) {
    const tickets = Math.max(1, Math.round(Math.pow(item.score, 2) * 10));
    for (let t = 0; t < tickets; t++) {
      weightedPool.push(item);
    }
  }

  const combinedEntropy = Math.abs((qrngValue || 0) + (prevEntropy || 0));
  const index = combinedEntropy % weightedPool.length;
  return weightedPool[index];
}

document.addEventListener('DOMContentLoaded', () => {
  const scanBtn = document.getElementById('scanBtn');
  const inputText = document.getElementById('inputText');
  const thresholdInput = document.getElementById('threshold');
  const resultsDiv = document.getElementById('results');

  scanBtn.addEventListener('click', async () => {
    const rawText = inputText.value;
    const threshold = parseFloat(thresholdInput.value) || 0.8;

    const dbModeRadio = document.querySelector('input[name="dbMode"]:checked');
    const selectedDbMode = dbModeRadio ? dbModeRadio.value : 'both';

    if (!rawText.trim()) {
      resultsDiv.innerHTML = '<em>Please enter text above.</em>';
      return;
    }

    const hasPIE = typeof PIE_DICTIONARY !== 'undefined';
    const hasLatin = typeof LATIN_DICTIONARY !== 'undefined';

    if (selectedDbMode === 'pie' && !hasPIE) {
      resultsDiv.innerHTML = '<strong style="color:red;">Error: PIE_DICTIONARY is not loaded.</strong>';
      return;
    }
    if (selectedDbMode === 'latin' && !hasLatin) {
      resultsDiv.innerHTML = '<strong style="color:red;">Error: LATIN_DICTIONARY is not loaded.</strong>';
      return;
    }
    if (selectedDbMode === 'both' && !hasPIE && !hasLatin) {
      resultsDiv.innerHTML = '<strong style="color:red;">Error: Neither PIE_DICTIONARY nor LATIN_DICTIONARY is loaded.</strong>';
      return;
    }

    const tokens = rawText.split(/(\s+|[^\w\s]+)/);

    const wordTokens = tokens.filter(
      (t) => t && !/^\s+$/.test(t) && !/^[^\w\s]+$/.test(t) && !STOP_WORDS.has(t.toLowerCase())
    );

    // Fetch QRNG batch once per scan via /api/proxy?length=...
    const qrngBatch = await fetchBatchModNumbers(Math.max(wordTokens.length, 1));
    let qrngIndex = 0;
    let prevEntropy = 0;
    const matchedWordLog = [];

    const translatedTokens = tokens.map((token) => {
      if (!token || /^\s+$/.test(token) || /^[^\w\s]+$/.test(token)) {
        return token;
      }

      const cleanWord = token.toLowerCase();

      if (STOP_WORDS.has(cleanWord)) {
        return '';
      }

      const stem = getStem(cleanWord);
      let candidateMatches = [];

      if (selectedDbMode === 'pie') {
        candidateMatches = findAllMatchesWithScores(cleanWord, stem, PIE_DICTIONARY, threshold);
      } else if (selectedDbMode === 'latin') {
        candidateMatches = findAllMatchesWithScores(cleanWord, stem, LATIN_DICTIONARY, threshold);
      } else if (selectedDbMode === 'both') {
        const pieMatches = hasPIE ? findAllMatchesWithScores(cleanWord, stem, PIE_DICTIONARY, threshold) : [];
        const latinMatches = hasLatin ? findAllMatchesWithScores(cleanWord, stem, LATIN_DICTIONARY, threshold) : [];
        candidateMatches = pieMatches.concat(latinMatches);
      }

      if (candidateMatches.length > 0) {
        const qrngValue = qrngBatch[qrngIndex++] || Math.floor(Math.random() * 10000);
        const chosen = quantumSelectWeighted(candidateMatches, qrngValue, prevEntropy);
        prevEntropy = qrngValue;

        if (chosen && chosen.value) {
          matchedWordLog.push({
            word: cleanWord,
            key: chosen.key,
            score: chosen.score,
            output: chosen.value
          });
          return chosen.value;
        }
      }

      return token;
    });

    const translatedSentence = translatedTokens
      .join('')
      .replace(/\s+/g, ' ')
      .trim();

    // Feature A: PIE-only 1.0 - 10.0 score
    const pieOnlyScore = scorePieOnlyOneToTen(rawText, threshold);

    // Feature B: Average similarity score across matched words
    const matchedAvg = computeMatchedWordsAverage(matchedWordLog, 2);

    // Feature 3: Breakdown chips + Copy Output button
    const breakdownItemsHtml = matchedWordLog
      .map(
        (m) =>
          `<span style="display:inline-block; margin:0.15rem; padding:0.2rem 0.45rem; background:#eef2ff; border-radius:4px; font-size:0.85rem;">` +
          `<strong>${m.word}</strong> → <em>${m.output}</em> (${m.key}, ${m.score.toFixed(3)})</span>`
      )
      .join('');

    const summaryHtml = `
      <div style="margin-bottom: 0.75rem; padding: 0.65rem 0.85rem; border-left: 3px solid #0066cc; background: #f4f8ff;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem; flex-wrap:wrap;">
          <div>
            <strong>PIE Score: ${pieOnlyScore.score.toFixed(1)} / 10</strong>
            <span> · Matched Avg: <strong>${matchedAvg.rawAverage.toFixed(3)}</strong> (spread: <strong>${matchedAvg.spreadAverage.toFixed(3)}</strong> across ${matchedAvg.matchedCount} matched words)</span>
          </div>
          <button id="copyOutputBtn" type="button" style="padding:0.3rem 0.65rem; font-size:0.85rem;">Copy Output</button>
        </div>
        <div style="margin-top:0.35rem; font-size:0.88rem; color:#444;">
          PIE Coverage: ${pieOnlyScore.coverage10.toFixed(1)}/10 · PIE Strength: ${pieOnlyScore.strength10.toFixed(1)}/10 (${pieOnlyScore.matched}/${pieOnlyScore.total} content words)
        </div>
      </div>
    `;

    const breakdownHtml =
      matchedWordLog.length > 0
        ? `<details style="margin-top:0.75rem;"><summary style="cursor:pointer; font-weight:600;">Matched Words (${matchedWordLog.length})</summary><div style="margin-top:0.4rem;">${breakdownItemsHtml}</div></details>`
        : '';

    resultsDiv.innerHTML =
      summaryHtml +
      `<p id="translatedOutputText" style="font-size: 1.1rem; line-height: 1.6;">${translatedSentence}</p>` +
      breakdownHtml;

    const copyBtn = document.getElementById('copyOutputBtn');
    if (copyBtn) {
      copyBtn.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(translatedSentence);
          copyBtn.textContent = 'Copied!';
          setTimeout(() => {
            copyBtn.textContent = 'Copy Output';
          }, 1500);
        } catch {
          copyBtn.textContent = 'Copy failed';
        }
      });
    }
  });
});
      
