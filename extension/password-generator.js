// Generated from src/lib/crypto/passwordGenerator.ts.
                                           
                                  
                 
                     
                     
                   
                   
                            
                    
                                   
                           
                                     
 

                                         
                           
                                                                  
                      
                   
 

const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWERCASE = 'abcdefghijklmnopqrstuvwxyz';
const NUMBERS = '0123456789';
const SYMBOLS = '!@#$%^&*()-_=+[]{}|;:,.<>?';
const AMBIGUOUS = new Set(['0', 'O', 'o', '1', 'l', 'I', '|']);

const PASSPHRASE_WORDS = [
  'amber', 'anchor', 'arch', 'ash', 'atlas', 'autumn', 'awning', 'basin',
  'beacon', 'belfry', 'birch', 'bison', 'blade', 'bloom', 'boulder', 'breeze',
  'bridge', 'bronze', 'brook', 'cairn', 'calyx', 'canyon', 'canvas', 'capstan',
  'cedar', 'chalice', 'chapel', 'cinder', 'cipher', 'citadel', 'clay', 'cliff',
  'clover', 'cobalt', 'column', 'compass', 'copper', 'coral', 'courtyard', 'creek',
  'crest', 'crown', 'crystal', 'cypress', 'dagger', 'dawn', 'delta', 'dune',
  'dusk', 'echo', 'eddy', 'elder', 'elm', 'ember', 'emerald', 'enclave',
  'epoch', 'estuary', 'etch', 'fable', 'falcon', 'fern', 'fjord', 'flint',
  'flora', 'folio', 'forge', 'fossil', 'fountain', 'frost', 'gable', 'galley',
  'garden', 'garnet', 'gate', 'gazelle', 'geyser', 'glacier', 'glade', 'glass',
  'grain', 'granite', 'gravel', 'grove', 'harbor', 'haven', 'hazel', 'hearth',
  'heather', 'heron', 'hollow', 'horizon', 'horn', 'indigo', 'inlet', 'iris',
  'iron', 'island', 'ivory', 'jade', 'jasper', 'juniper', 'keel', 'kelp',
  'kestrel', 'kettle', 'keyway', 'kiln', 'knoll', 'lagoon', 'lantern', 'larch',
  'lark', 'lattice', 'laurel', 'ledger', 'lichen', 'linen', 'lintel', 'locket',
  'loam', 'lodge', 'lofty', 'lotus', 'louvre', 'lumina', 'maple', 'marble',
  'marsh', 'meadow', 'meridian', 'mesa', 'mineral', 'mint', 'mirage', 'mist',
  'monolith', 'moor', 'mortar', 'moss', 'mural', 'myrtle', 'nectar', 'needle',
  'nimbus', 'oak', 'oasis', 'obsidian', 'ochre', 'olive', 'onyx', 'opal',
  'orchard', 'osprey', 'otter', 'outpost', 'parchment', 'pavilion', 'pebble', 'pillar',
  'pine', 'plinth', 'plume', 'poplar', 'portico', 'prairie', 'prism', 'quartz',
  'quill', 'quiver', 'rain', 'rampart', 'raven', 'reed', 'reef', 'relic',
  'ridge', 'ripple', 'river', 'rivet', 'roost', 'rowan', 'rubble', 'rune',
  'russet', 'sable', 'saddle', 'saffron', 'sage', 'sandstone', 'sapphire', 'satin',
  'scarf', 'sconce', 'scroll', 'seabird', 'seal', 'sediment', 'sequoia', 'shale',
  'shelter', 'shingle', 'shore', 'silo', 'silver', 'slate', 'solstice', 'sparrow',
  'spire', 'spruce', 'steeple', 'stone', 'storm', 'strand', 'summit', 'sundial',
  'sycamore', 'tallow', 'tamarack', 'terrace', 'thatch', 'thistle', 'thorn', 'thrush',
  'timber', 'tinder', 'topaz', 'torrent', 'tower', 'travertine', 'trellis', 'trench',
  'trident', 'trillium', 'tundra', 'turret', 'umber', 'umbra', 'valley', 'vault',
  'velvet', 'veranda', 'verdant', 'vermilion', 'vessel', 'vesper', 'viaduct', 'vigil',
  'vortex', 'warden', 'watch', 'weaver', 'willow', 'windward', 'wren', 'yarrow',
];

/**
 * Unbiased cryptographic random integer in [0, max).
 * Uses rejection sampling over 32-bit unsigned integers to eliminate modulo bias.
 */
export function secureRandomInt(max        )         {
  if (!Number.isInteger(max) || max <= 0 || max > 0xffffffff) {
    throw new RangeError('secureRandomInt max must be a positive 32-bit integer.');
  }
  if (max === 1) return 0;

  const limit = Math.floor(0x1_0000_0000 / max) * max;
  const buf = new Uint32Array(1);
  while (true) {
    globalThis.crypto.getRandomValues(buf);
    const val = buf[0];
    if (val < limit) {
      return val % max;
    }
  }
}

function shuffleArray   (items     )      {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = secureRandomInt(i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

function filterChars(charset        , excludeAmbiguous         )         {
  if (!excludeAmbiguous) return charset;
  return [...charset].filter((ch) => !AMBIGUOUS.has(ch)).join('');
}

export const DEFAULT_GENERATOR_OPTIONS                           = {
  mode: 'password',
  length: 20,
  uppercase: true,
  lowercase: true,
  numbers: true,
  symbols: true,
  excludeAmbiguous: false,
  wordCount: 5,
  separator: '-',
  capitalizeWords: true,
  includeNumberInPassphrase: true,
};

export function generateSecret(options                          )         {
  if (options.mode === 'passphrase') {
    const count = Math.min(Math.max(options.wordCount, 3), 10);
    const words           = [];
    for (let i = 0; i < count; i += 1) {
      let word = PASSPHRASE_WORDS[secureRandomInt(PASSPHRASE_WORDS.length)];
      if (options.capitalizeWords) {
        word = word.charAt(0).toUpperCase() + word.slice(1);
      }
      words.push(word);
    }
    if (options.includeNumberInPassphrase) {
      const idx = secureRandomInt(words.length);
      words[idx] = `${words[idx]}${secureRandomInt(90) + 10}`;
    }
    return words.join(options.separator);
  }

  const pools           = [];
  if (options.uppercase) pools.push(filterChars(UPPERCASE, options.excludeAmbiguous));
  if (options.lowercase) pools.push(filterChars(LOWERCASE, options.excludeAmbiguous));
  if (options.numbers) pools.push(filterChars(NUMBERS, options.excludeAmbiguous));
  if (options.symbols) pools.push(filterChars(SYMBOLS, options.excludeAmbiguous));

  const activePools = pools.filter((p) => p.length > 0);
  if (activePools.length === 0) {
    activePools.push(filterChars(LOWERCASE, options.excludeAmbiguous));
  }

  const length = Math.min(Math.max(options.length, Math.max(8, activePools.length)), 64);
  const fullPool = activePools.join('');

  const chars           = [];
  // Guarantee at least one character from each active class
  for (const pool of activePools) {
    chars.push(pool.charAt(secureRandomInt(pool.length)));
  }
  while (chars.length < length) {
    chars.push(fullPool.charAt(secureRandomInt(fullPool.length)));
  }

  return shuffleArray(chars).join('');
}

/** Conservative entropy for the generator's actual word selection, not the
 * displayed phrase's character count. Deterministic capitalization/separators
 * add no entropy; the optional number is deliberately not counted. */
export function estimateGeneratedPassphraseStrength(options                          )                         {
  const entropyBits = Math.floor(Math.min(Math.max(options.wordCount, 3), 10) * Math.log2(new Set(PASSPHRASE_WORDS).size));
  const score = entropyBits < 36 ? 0 : entropyBits < 52 ? 1 : entropyBits < 70 ? 2 : entropyBits < 96 ? 3 : 4;
  const labels = ['Very Weak','Weak','Fair','Strong','Very Strong']         ;
  return {score, label: labels[score], entropyBits, guidance: 'Conservative estimate from random word choices; use more words for important accounts.'};
}

export function estimatePasswordStrength(password        )                         {
  if (!password) {
    return {
      score: 0,
      label: 'Very Weak',
      entropyBits: 0,
      guidance: 'Enter a password or passphrase to measure strength.',
    };
  }

  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigits = /[0-9]/.test(password);
  const hasSymbols = /[^a-zA-Z0-9\s]/.test(password);
  const hasSpacesOrSep = /[\s\-_.]/.test(password);

  let poolSize = 0;
  if (hasLower) poolSize += 26;
  if (hasUpper) poolSize += 26;
  if (hasDigits) poolSize += 10;
  if (hasSymbols) poolSize += 32;
  if (hasSpacesOrSep && poolSize === 0) poolSize += 4;
  if (poolSize === 0) poolSize = 26;

  // Adjust for unique characters and simple repeats/sequences
  const uniqueChars = new Set(password).size;
  const uniquenessRatio = uniqueChars / password.length;
  let penalty = 1;
  if (/^(.)\1+$/.test(password)) penalty *= 0.2;
  if (/(0123|1234|2345|3456|4567|5678|6789|abcd|bcde|qwerty|password|admin|letmein)/i.test(password)) {
    penalty *= 0.55;
  }

  const rawEntropy = Math.log2(poolSize) * password.length;
  const entropyBits = Math.round(rawEntropy * (0.4 + 0.6 * uniquenessRatio) * penalty);

  if (entropyBits < 36 || password.length < 8) {
    return {
      score: 0,
      label: 'Very Weak',
      entropyBits,
      guidance: 'Use at least 12 characters or 4 unrelated words.',
    };
  }
  if (entropyBits < 52) {
    return {
      score: 1,
      label: 'Weak',
      entropyBits,
      guidance: 'Add length and mix character classes to resist brute force.',
    };
  }
  if (entropyBits < 70) {
    return {
      score: 2,
      label: 'Fair',
      entropyBits,
      guidance: 'Suitable for low-risk accounts; 16+ characters is recommended for primary vaults.',
    };
  }
  if (entropyBits < 96) {
    return {
      score: 3,
      label: 'Strong',
      entropyBits,
      guidance: 'Strong resistance against offline cracking attempts.',
    };
  }
  return {
    score: 4,
    label: 'Very Strong',
    entropyBits,
    guidance: 'High entropy credential with strong resistance to exhaustive search.',
  };
}
