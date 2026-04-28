// Text Analyzer Tool
document.addEventListener('DOMContentLoaded', () => {
    const textInput = document.getElementById('text-input');
    const btnClear = document.getElementById('btn-text-clear');
    
    // Status elements
    const statChars = document.getElementById('stat-chars');
    const statCharsNoSpace = document.getElementById('stat-chars-no-space');
    const statWords = document.getElementById('stat-words');
    const statSentences = document.getElementById('stat-sentences');
    const statParagraphs = document.getElementById('stat-paragraphs');

    function analyzeText() {
        const text = textInput.value;
        const trimmedText = text.trim();
        
        // 1. Characters (with spaces) - using Array.from allows true logical multi-byte parsing
        const charCount = Array.from(text).length;
        
        // 2. Characters (no spaces)
        const charNoSpaceCount = Array.from(text.replace(/\s+/g, '')).length;
        
        // 3. Words
        // Split by whitespace and filter out empty strings
        const words = trimmedText.split(/\s+/).filter(word => word.length > 0);
        const wordCount = words.length;

        // 4. Sentences
        // Split by period, exclamation, question mark followed by space or end of string
        const sentences = text.split(/[.!?]+(?=\s|$)/).filter(s => s.trim().length > 0);
        const sentenceCount = sentences.length;

        // 5. Paragraphs
        // Split by regex parsing consecutive newlines
        const paragraphs = text.split(/\n\s*\n/).filter(p => p.trim().length > 0);
        const paragraphCount = paragraphs.length;

        // Update DOM
        // Add a slight animation class for impact
        updateStatDOM(statChars, charCount);
        updateStatDOM(statCharsNoSpace, charNoSpaceCount);
        updateStatDOM(statWords, wordCount);
        updateStatDOM(statSentences, sentenceCount);
        updateStatDOM(statParagraphs, paragraphCount);
    }

    function updateStatDOM(element, value) {
        if (element.textContent !== value.toString()) {
            element.textContent = value;
            // Quick flash effect toggle via class
            element.parentElement.classList.add('stat-pulse');
            setTimeout(() => {
                element.parentElement.classList.remove('stat-pulse');
            }, 150);
        }
    }

    // Debounce for large text inputs
    let analyzeTimer;
    function debouncedAnalyze() {
        clearTimeout(analyzeTimer);
        analyzeTimer = setTimeout(analyzeText, 150);
    }

    // Event Listeners
    textInput.addEventListener('input', debouncedAnalyze);

    btnClear.addEventListener('click', () => {
        textInput.value = '';
        analyzeText();
    });

    // Initial run
    analyzeText();
});
