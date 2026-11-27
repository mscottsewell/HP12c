// HP12c Help System - Examples and Documentation

/** @type {Object.<string, {title: string, examples: Array<{name: string, problem: string, steps: string[], result: string}>}>} */
let exampleData = {};
let faqDataPromise = null;

// Load FAQ data from JSON file
function loadFAQData() {
    if (!faqDataPromise) {
        faqDataPromise = fetch('./faq-data.json')
            .then(response => {
                if (!response.ok) throw new Error(`Failed to load FAQ data (${response.status})`);
                return response.json();
            })
            .then(data => { exampleData = data; })
            .catch(error => {
                faqDataPromise = null;
                throw error;
            });
    }
    return faqDataPromise;
}

let currentCategory = null;
let currentCategoryKey = null;
let helpExpanded = false;
let categoryRequest = 0;

function toggleFAQ() {
    const helpContent = document.getElementById('help-content');
    const helpSection = document.querySelector('.help-section');
    const faqBtn = document.getElementById('faq-btn');
    
    if (helpExpanded) {
        // Collapse everything
        collapseFAQ();
    } else {
        // Expand and show category menu
        helpContent.style.display = 'block';
        helpSection.classList.remove('collapsed');
        faqBtn.style.display = 'none';
        showCategoryMenu();
        helpExpanded = true;
    }
}

function collapseFAQ() {
    const helpContent = document.getElementById('help-content');
    const helpSection = document.querySelector('.help-section');
    const faqBtn = document.getElementById('faq-btn');
    
    helpContent.style.display = 'none';
    helpSection.classList.add('collapsed');
    faqBtn.style.display = 'block';
    helpExpanded = false;
    currentCategoryKey = null;
}

function showCategoryMenu() {
    currentCategoryKey = null;
    document.getElementById('help-categories-view').style.display = 'block';
    document.getElementById('help-tips').style.display = 'none';
    document.getElementById('help-example-list').style.display = 'none';
    document.getElementById('help-example-detail').style.display = 'none';
}

function backToCategoryMenu() {
    showCategoryMenu();
}

function toggleHelp(mode) {
    // Deprecated - kept for compatibility if needed
    toggleFAQ();
}

function showHelpDefault() {
    // Deprecated - replaced by category menu
    showCategoryMenu();
}

function showExamplesMenu() {
    // Deprecated - replaced by category menu
    showCategoryMenu();
}

async function showCategory(categoryKey) {
    const request = ++categoryRequest;
    currentCategoryKey = categoryKey;
    
    // Handle tips specially - show the tips view instead of example list
    if (categoryKey === 'tips') {
        document.getElementById('help-categories-view').style.display = 'none';
        document.getElementById('help-tips').style.display = 'block';
        document.getElementById('help-example-list').style.display = 'none';
        document.getElementById('help-example-detail').style.display = 'none';
        return;
    }
    
    document.getElementById('help-categories-view').style.display = 'none';
    document.getElementById('help-tips').style.display = 'none';
    document.getElementById('help-example-list').style.display = 'block';
    document.getElementById('help-example-detail').style.display = 'none';
    const title = document.getElementById('category-title');
    title.textContent = 'Loading examples...';
    const buttonContainer = document.getElementById('example-buttons');
    buttonContainer.innerHTML = '';

    try {
        await loadFAQData();
        if (currentCategoryKey !== categoryKey || request !== categoryRequest) return;
        currentCategory = exampleData[categoryKey];
        if (!currentCategory || typeof currentCategory.title !== 'string' || !Array.isArray(currentCategory.examples)) {
            throw new Error(`Invalid FAQ category: ${categoryKey}`);
        }
    } catch (error) {
        console.error('Error loading FAQ data:', error);
        if (currentCategoryKey !== categoryKey || request !== categoryRequest) return;
        title.textContent = 'Unable to load examples. Check your connection and retry.';
        const retry = document.createElement('button');
        retry.className = 'help-example-btn';
        retry.textContent = 'Retry';
        retry.onclick = () => showCategory(categoryKey);
        buttonContainer.appendChild(retry);
        return;
    }

    title.textContent = currentCategory.title;
    
    currentCategory.examples.forEach((example, index) => {
        const btn = document.createElement('button');
        btn.className = 'help-example-btn';
        btn.textContent = example.name;
        btn.onclick = () => showExample(index);
        buttonContainer.appendChild(btn);
    });
}

function formatStep(step) {
    // Replace backtick content with code tags for shaded background
    return step.replace(/`([^`]+)`/g, (match, content) => {
        // Keep the original text so users can copy/paste symbols like x̄
        return `<code>${content}</code>`;
    });
}

function showExample(exampleIndex) {
    const example = currentCategory.examples[exampleIndex];
    
    document.getElementById('help-example-list').style.display = 'none';
    document.getElementById('help-example-detail').style.display = 'block';
    
    // Set the title in the header
    document.getElementById('example-title').textContent = example.name;
    
    const content = document.getElementById('example-content');
    content.innerHTML = `
        <div class="example-problem">
            <strong>Problem:</strong> ${example.problem}
        </div>
        <div class="example-steps">
            <button type="button" class="steps-header" aria-expanded="false" onclick="toggleSteps(this)">
                <strong>Steps</strong> <span class="toggle-icon">▶ Click to show</span>
            </button>
            <ol class="steps-list" style="display: none;">
                ${example.steps.map(step => `<li>${formatStep(step)}</li>`).join('')}
            </ol>
        </div>
        <div class="example-result">
            <strong>Result:</strong> ${example.result}
        </div>
    `;
}

function toggleSteps(header) {
    const stepsList = header.nextElementSibling;
    const icon = header.querySelector('.toggle-icon');
    const helpContent = document.getElementById('help-content');
    
    if (stepsList.style.display === 'none') {
        header.setAttribute('aria-expanded', 'true');
        stepsList.style.display = 'block';
        icon.textContent = '▼ Click to hide';
        // Expand the help content area to fit the steps
        helpContent.style.maxHeight = '600px';
    } else {
        header.setAttribute('aria-expanded', 'false');
        stepsList.style.display = 'none';
        icon.textContent = '▶ Click to show';
        // Restore original max height
        helpContent.style.maxHeight = '400px';
    }
}

function backToExampleList() {
    document.getElementById('help-example-detail').style.display = 'none';
    document.getElementById('help-example-list').style.display = 'block';
}
