// Advanced String Generator Logic
document.addEventListener('DOMContentLoaded', () => {
    const btnGenerate = document.getElementById('btn-generate-string');
    const btnCopy = document.getElementById('btn-str-copy');
    const outputArea = document.getElementById('str-output');
    
    // Checkboxes
    const chkAz = document.getElementById('chk-az');
    const chkAZ = document.getElementById('chk-AZ');
    const chkNum = document.getElementById('chk-num');
    const chkSym = document.getElementById('chk-sym');
    const chkEmo = document.getElementById('chk-emo');

    // Number Inputs
    const inputChars = document.getElementById('num-chars');
    const inputWords = document.getElementById('num-words');
    const inputSentences = document.getElementById('num-sentences');

    // Dictionaries
    const set_az = 'abcdefghijklmnopqrstuvwxyz';
    const set_AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    const set_num = '0123456789';
    const set_sym = '!@#$%^&*()_+-=[]{}|;:\'",.<>/?~`';
    // Small subset of emojis
    const set_emo = ['😀','😂','🥰','😎','🤔','🙌','✨','🔥','🎉','🚀','🌟','💡','🎈','🍕','🍔','🐶','🐱','🌍','🎵','❤️'];

    function getCharset() {
        let pool = '';
        if (chkAz.checked) pool += set_az;
        if (chkAZ.checked) pool += set_AZ;
        if (chkNum.checked) pool += set_num;
        if (chkSym.checked) pool += set_sym;
        return pool;
    }

    function getRandomChar(pool, includeEmoji) {
        // Decide if we should return an emoji randomly 
        // to balance out the frequency so it's not all emojis if pool is small.
        if (includeEmoji && pool.length > 0) {
            if (Math.random() < 0.1) { // 10% chance of emoji if checked alongside others
                return set_emo[Math.floor(Math.random() * set_emo.length)];
            }
        } else if (includeEmoji && pool.length === 0) {
            return set_emo[Math.floor(Math.random() * set_emo.length)];
        }

        if (pool.length === 0) return 'a'; // Fallback
        
        return pool.charAt(Math.floor(Math.random() * pool.length));
    }

    function generate() {
        const charLimit = parseInt(inputChars.value);
        const wordLimit = parseInt(inputWords.value);
        const sentenceLimit = parseInt(inputSentences.value);

        // Validation bounds
        if (charLimit < 1) return showError("Characters must be at least 1.");
        if (charLimit > 25000) return showError("Exceeded hard programmatic limit of 25,000 characters for browser safety.");
        if (wordLimit < 1) return showError("Words must be at least 1.");
        if (wordLimit > 10000) return showError("Exceeded hard limit of 10,000 words.");
        if (sentenceLimit < 1) return showError("Sentences must be at least 1.");
        if (sentenceLimit > 5000) return showError("Exceeded hard limit of 5,000 sentences.");

        // Check if constraints are geometrically possible
        // Minimum chars needed:
        // Every word must be at least 1 char. 
        // We have wordLimit words. Thus, we have wordLimit - 1 spaces at minimum.
        // Also every sentence (except possibly the last if we don't care, but usually sentences end with `.`).
        // Actually, we use period plus space to separate sentences: `. `
        // Sentence ends inside the string consume 2 chars. The very last one could just be a period (1 char) or nothing. To be safe, let's assume it ends with `.`.
        // So a string of 2 sentences, 2 words: "A. B." -> 5 chars.
        
        const minCharsRequired = wordLimit + (wordLimit - 1); // 1 letter per word + spaces separating them
        
        if (charLimit < minCharsRequired) {
            return showError(`Cannot fit ${wordLimit} words in ${charLimit} chars. You need at least ${minCharsRequired} chars.`);
        }
        
        if (sentenceLimit > wordLimit) {
             return showError(`Cannot have more sentences (${sentenceLimit}) than words (${wordLimit}).`);
        }

        let pool = getCharset();
        const useEmoji = chkEmo.checked;

        if (pool.length === 0 && !useEmoji) {
            return showError("Please select at least one Character Pool.");
        }

        UIUtils.hideError('str-error-container');

        // Logic to build the string correctly:
        // 1. We allocate words to sentences. e.g. 20 words into 2 sentences -> [10, 10]
        const wordsPerSentence = Array(sentenceLimit).fill(1);
        let remainingWords = wordLimit - sentenceLimit;
        while (remainingWords > 0) {
            wordsPerSentence[Math.floor(Math.random() * sentenceLimit)]++;
            remainingWords--;
        }

        // 2. We have the word layout. Now we know exactly how many punctuation characters/spaces we need.
        // Each word separated by space within a sentence.
        // Each sentence ended by a period.
        // Example: sentence 1 has 3 words, sentence 2 has 2 words.
        // "w1 w2 w3. w4 w5." -> Words(w1..w5), Spaces(after w1, w2, w4), periods(after w3, w5), space after period (after w3.).
        // Let's count fixed structural characters.
        let structuralCharsCount = 0;
        
        let wordLengths = Array(wordLimit).fill(1);
        
        // Count punctuation and spaces
        for (let i = 0; i < sentenceLimit; i++) {
            // inside sentence spaces
            structuralCharsCount += (wordsPerSentence[i] - 1);
            // end of sentence period
            structuralCharsCount += 1;
            // space after sentence if not last
            if (i < sentenceLimit - 1) structuralCharsCount += 1;
        }

        let charsAvailableForWords = charLimit - structuralCharsCount;
        
        if (charsAvailableForWords < wordLimit) {
            return showError(`Not enough characters to fit the requested word lengths and punctuation. Minimum needed: ${structuralCharsCount + wordLimit}.`);
        }

        // 3. We distribute available chars among words.
        let charsToDistribute = charsAvailableForWords - wordLimit; // since every word has length 1 already
        while (charsToDistribute > 0) {
            wordLengths[Math.floor(Math.random() * wordLimit)]++;
            charsToDistribute--;
        }

        // 4. Generate the payload
        let result = "";
        let wordIndex = 0;

        for (let i = 0; i < sentenceLimit; i++) {
            for (let j = 0; j < wordsPerSentence[i]; j++) {
                // Generate word of length wordLengths[wordIndex]
                let wl = wordLengths[wordIndex];
                let word = "";
                
                // Keep emojis as length 1 calculation or 2? 
                // Emojis often count as 2 chars in JS.
                // For simplicity of precise char limits, we must be careful with emojis.
                for (let c = 0; c < wl; c++) {
                    let char = getRandomChar(pool, useEmoji);
                    // if emoji, it might be length 2. 
                    if (char.length === 2 && c + 1 < wl) {
                        word += char;
                        c++; // skip next char
                    } else if (char.length === 2 && c + 1 === wl) {
                        // can't fit emoji, fallback to letter
                        word += getRandomChar(set_az, false);
                    } else {
                        word += char;
                    }
                }

                // If First word of sentence and we have uppercase, maybe capitalize it
                if (j === 0 && chkAZ.checked && set_az.includes(word[0])) {
                    word = word[0].toUpperCase() + word.slice(1);
                }

                result += word;
                
                if (j < wordsPerSentence[i] - 1) {
                    result += " "; // Space between words
                }
                wordIndex++;
            }
            
            result += "."; // End of sentence
            if (i < sentenceLimit - 1) {
                result += " "; // Space next sentence
            }
        }

        // If JS string length slightly mismatched due to surrogate pairs (emojis), we truncate or pad
        // This is a brutal edge case fallback to guarantee absolute precision.
        while (result.length > charLimit) {
            const arr = Array.from(result);
            if(arr.length === result.length) {
                result = result.slice(0, charLimit); // safe slice
            } else {
                // Surrogate pair slice
                result = arr.slice(0, arr.length-1).join('');
            }
        }
        while (result.length < charLimit) {
            result += getRandomChar(pool, false);
        }

        outputArea.value = result;
        UIUtils.updateStatus('str-status', 'Generated Successfully', 'valid');
    }

    function showError(msg) {
        outputArea.value = '';
        UIUtils.showError('str-error-container', 'str-error-message', msg);
        UIUtils.updateStatus('str-status', 'Constraint Error', 'invalid');
    }

    btnGenerate.addEventListener('click', generate);

    btnCopy.addEventListener('click', () => {
        UIUtils.copyToClipboard(outputArea.value, btnCopy);
    });
});
