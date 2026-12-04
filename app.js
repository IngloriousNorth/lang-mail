/**
 * Set of articles, prepositions, and stop words to strip from the final output
 */
const STOP_WORDS = new Set([
  'a', 'an', 'the', 'that', 'there', 'what', 'who', 'where', 'why', 'when', 'how', 'is','and','or','not', 'it',
  'about', 'above', 'across', 'after', 'at', 'behind', 'below', 'beside', 
  'between', 'by', 'concerning', 'considering', 'despite', 'down', 'during', 
  'for', 'from', 'in', 'inside', 'into', 'like', 'near', 'of', 'off', 'on', 'onto', 
  'out', 'over', 'past', 'to', 'toward', 'towards', 'under', 
  'until', 'up', 'upon', 'with', 'without'
]);

function scoreParagraphPieOneToTen(rawText, threshold = 0.8) {
  if (!rawText || typeof PIE_DICTIONARY === 'undefined') {
    return { score: 0.0, coverage10: 0.0, strength10: 0.0, matched: 0, total: 0 };
  }

  const keys = Object.keys(PIE_DICTIONARY);
  const words = (rawText.match(/[a-zA-Z0-9']+/g) || [])
    .map((w) => w.toLowerCase())
    .filter((w) => !STOP_WORDS.has(w) && /[a-zA-Z]/.test(w));

  if (words.length === 0) {
    return { score: 0.0, coverage10: 0.0, strength10: 0.0, matched: 0, total: 0 };
  }

  let matched = 0;
  let scoreSum = 0;

  for (const word of words) {
    const stem = getStem(word);
    let best = 0;

    for (const key of keys) {
      let sim = jaroWinkler(word, key);
      if (sim < threshold && word.length > 4) {
        sim = Math.max(sim, jaroWinkler(stem, key));
      }
      if (sim > best) best = sim;
    }

    if (best >= threshold) {
      matched++;
      scoreSum += best;
    }
  }

  if (matched === 0) {
    return { score: 0.0, coverage10: 0.0, strength10: 0.0, matched: 0, total: words.length };
  }

  const coverage10 = (matched / words.length) * 10;
  const strength10 = (scoreSum / matched) * 10;
  const rawComposite = coverage10 * 0.7 + strength10 * 0.3;
  const clampedScore = Math.min(10, Math.max(1, rawComposite));

  return {
    score: Number(clampedScore.toFixed(1)),
    coverage10: Number(coverage10.toFixed(1)),
    strength10: Number(strength10.toFixed(1)),
    matched,
    total: words.length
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
 * Query val.town proxy with a length parameter to fetch a batch of QRNG numbers at once
 */
/**
 * Converts a hex string (e.g., "eae187...") into an array of numbers.
 * Defaults to 1 byte (2 hex chars = 0..255) per number, or use chunkBytes = 2 (0..65535)
 * / chunkBytes = 4 (0..4294967295) for wider integer ranges.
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
 * Converts a hex string (e.g., "eae187...") into an array of numbers.
 * Defaults to 1 byte (2 hex chars = 0..255) per number, or use chunkBytes = 2 (0..65535)
 * / chunkBytes = 4 (0..4294967295) for wider integer ranges.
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

async function fetchBatchModNumbers(count = 10, chunkBytes = 1) {
  const byteLength = Math.max(1, count * chunkBytes);

  try {
    const response = await fetch(
      `https://selapian--2f58e6388fb311f1b0781607ee4eb77e.web.val.run/?length=${byteLength}`
    );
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
 * Returns an array of matching translation values whose score meets or exceeds the threshold
 */
function findAllMatches(word, stem, dictionary, threshold) {
  if (!dictionary) return [];

  const keys = Object.keys(dictionary);
  let matches = [];

  for (let i = 0; i < keys.length; i++) {
    const key = keys[i];
    let score = jaroWinkler(word, key);

    if (score < threshold && word.length > 4) {
      const stemScore = jaroWinkler(stem, key);
      score = Math.max(score, stemScore);
    }

    if (score >= threshold) {
      matches.push(dictionary[key]);
    }
  }

  return matches;
}

/**
 * Quantum selection algorithm using an existing batch array: arr[QRNG % arr.length]
 */
function quantumSelectFromBatch(arr, qrngValue) {
  if (!arr || arr.length === 0) return null;
  const index = Math.abs(qrngValue) % arr.length;
  return arr[index];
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

    // Filter down to the words that actually need quantum selection to know how large a batch to fetch
    const wordTokens = tokens.filter(t => t && !/^\s+$/.test(t) && !/^[^\w\s]+$/.test(t) && !STOP_WORDS.has(t.toLowerCase()));

    // 1. CALL THE API EXACTLY ONCE FOR THE ENTIRE BATCH
    const qrngBatch = await fetchBatchModNumbers(Math.max(wordTokens.length, 1));
    let qrngIndex = 0;

    // 2. Process tokens using the single pre-fetched batch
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
        candidateMatches = findAllMatches(cleanWord, stem, PIE_DICTIONARY, threshold);
      } else if (selectedDbMode === 'latin') {
        candidateMatches = findAllMatches(cleanWord, stem, LATIN_DICTIONARY, threshold);
      } else if (selectedDbMode === 'both') {
        const pieMatches = hasPIE ? findAllMatches(cleanWord, stem, PIE_DICTIONARY, threshold) : [];
        const latinMatches = hasLatin ? findAllMatches(cleanWord, stem, LATIN_DICTIONARY, threshold) : [];
        candidateMatches = pieMatches.concat(latinMatches);
      }

      // If we found matching candidates, apply your quantum selection using the next number from our single batch
      if (candidateMatches.length > 0) {
        const qrngValue = qrngBatch[qrngIndex++] || Math.floor(Math.random() * 10000);
        const selectedTranslation = quantumSelectFromBatch(candidateMatches, qrngValue);
        if (selectedTranslation) {
          return selectedTranslation;
        }
      }

      return token;
    });

    const translatedSentence = translatedTokens
      .join('')
      .replace(/\s+/g, ' ')
      .trim();
    
    const pieScore = scoreParagraphPieCognates(rawText, threshold);

const scoreSummaryHtml = `
  <div style="margin-bottom: 0.75rem; padding: 0.6rem 0.8rem; border-left: 3px solid #4a6cf7; background: #f8f9ff;">
    <strong>PIE Cognate Score: ${pieScore.compositeScorePercent}%</strong>
    <span> (${pieScore.matchedCount}/${pieScore.evaluatedCount} content words matched at ${pieScore.coveragePercent}% coverage, avg similarity ${pieScore.avgSimilarityPercent}%)</span>
  </div>
`;

resultsDiv.innerHTML =
  scoreSummaryHtml +
  `<p style="font-size: 1.1rem; line-height: 1.6;">${translatedSentence}</p>`;
  });
});
