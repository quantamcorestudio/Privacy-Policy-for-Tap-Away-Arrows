document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const htmlEl = document.documentElement;
    const themeToggleBtn = document.getElementById('theme-toggle');
    const printBtn = document.getElementById('print-btn');
    const searchInput = document.getElementById('policy-search');
    const clearSearchBtn = document.getElementById('clear-search');
    const navbar = document.getElementById('navbar');
    const docSections = document.querySelectorAll('.doc-section');
    const heroSection = document.getElementById('hero');
    const tocLinks = document.querySelectorAll('.toc-link');
    const docBody = document.getElementById('doc-body');

    // Store original innerHTML for search restoration
    docSections.forEach(section => {
        section.dataset.originalHtml = section.innerHTML;
    });

    /* ==========================================================================
       Theme Toggle Handler
       ========================================================================== */
    const initTheme = () => {
        const storedTheme = localStorage.getItem('theme');
        if (storedTheme) {
            htmlEl.setAttribute('data-theme', storedTheme);
        } else {
            const systemPrefersLight = window.matchMedia('(prefers-color-scheme: light)').matches;
            const defaultTheme = systemPrefersLight ? 'light' : 'dark';
            htmlEl.setAttribute('data-theme', defaultTheme);
        }
    };

    const toggleTheme = () => {
        const currentTheme = htmlEl.getAttribute('data-theme');
        const newTheme = currentTheme === 'dark' ? 'light' : 'dark';
        htmlEl.setAttribute('data-theme', newTheme);
        localStorage.setItem('theme', newTheme);
    };

    themeToggleBtn.addEventListener('click', toggleTheme);
    initTheme();

    /* ==========================================================================
       Navbar Scroll Style
       ========================================================================== */
    const handleNavbarScroll = () => {
        if (window.scrollY > 15) {
            navbar.classList.add('scrolled');
        } else {
            navbar.classList.remove('scrolled');
        }
    };

    window.addEventListener('scroll', handleNavbarScroll);
    handleNavbarScroll(); // Run once in case user loads page scrolled down

    /* ==========================================================================
       Print Handler
       ========================================================================== */
    printBtn.addEventListener('click', () => {
        window.print();
    });

    /* ==========================================================================
       Scroll Spy & Active Link Highlighting
       ========================================================================== */
    // Combine hero and document sections for scroll spy
    const spyTargets = [heroSection, ...docSections];
    
    const scrollSpyOptions = {
        root: null,
        // Trigger active when target occupies top section of viewport
        rootMargin: '-80px 0px -70% 0px',
        threshold: 0
    };

    const scrollSpyCallback = (entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                const id = entry.target.getAttribute('id');
                
                // Remove active class from all links
                tocLinks.forEach(link => {
                    link.classList.remove('active');
                    const href = link.getAttribute('href');
                    if (href === `#${id}`) {
                        link.classList.add('active');
                    }
                });
            }
        });
    };

    const observer = new IntersectionObserver(scrollSpyCallback, scrollSpyOptions);
    spyTargets.forEach(target => {
        if (target) observer.observe(target);
    });

    // Fallback: If scrolling fast, active index might miss intermediate targets.
    // Click on scrollspy link handles manual active setting.
    tocLinks.forEach(link => {
        link.addEventListener('click', (e) => {
            tocLinks.forEach(l => l.classList.remove('active'));
            link.classList.add('active');
        });
    });

    /* ==========================================================================
       Search & Highlight Functionality
       ========================================================================== */
    let searchTimeout = null;

    // Helper to highlight matching text in elements recursively without breaking HTML tags
    const highlightTextInNode = (node, query) => {
        if (node.nodeType === Node.TEXT_NODE) {
            const textValue = node.nodeValue;
            const lowerValue = textValue.toLowerCase();
            const index = lowerValue.indexOf(query);
            
            if (index !== -1) {
                const span = document.createElement('span');
                span.className = 'match-highlight-temp-container'; // Temporary container
                
                let remainingText = textValue;
                let currentIndex = index;
                let resultHtml = '';
                
                while (currentIndex !== -1) {
                    const matchText = remainingText.substr(currentIndex, query.length);
                    const beforeText = remainingText.substring(0, currentIndex);
                    
                    resultHtml += escapeHtml(beforeText) + `<span class="match-highlight">${escapeHtml(matchText)}</span>`;
                    
                    remainingText = remainingText.substring(currentIndex + query.length);
                    currentIndex = remainingText.toLowerCase().indexOf(query);
                }
                
                resultHtml += escapeHtml(remainingText);
                
                span.innerHTML = resultHtml;
                
                // Replace text node with the highlighted nodes
                const parent = node.parentNode;
                while (span.firstChild) {
                    parent.insertBefore(span.firstChild, node);
                }
                parent.removeChild(node);
            }
        } else if (node.nodeType === Node.ELEMENT_NODE && node.nodeName !== 'SCRIPT' && node.nodeName !== 'STYLE' && !node.classList.contains('service-badge') && !node.classList.contains('inline-arrow')) {
            // Recurse children. Iterate backwards because we modify children list during replacement
            for (let i = node.childNodes.length - 1; i >= 0; i--) {
                highlightTextInNode(node.childNodes[i], query);
            }
        }
    };

    // Helper to escape HTML to prevent XSS during search replacement
    const escapeHtml = (text) => {
        const div = document.createElement('div');
        div.innerText = text;
        return div.innerHTML;
    };

    const performSearch = () => {
        const query = searchInput.value.trim().toLowerCase();
        
        // Remove existing "no results" message if it exists
        const existingNoResults = document.querySelector('.no-results');
        if (existingNoResults) {
            existingNoResults.remove();
        }

        if (query === '') {
            // Restore all sections to original state
            docSections.forEach(section => {
                section.innerHTML = section.dataset.originalHtml;
                section.classList.remove('fade-out');
            });
            clearSearchBtn.style.display = 'none';
            return;
        }

        clearSearchBtn.style.display = 'flex';
        let matchCount = 0;

        docSections.forEach(section => {
            // Restore section first to perform clean search
            section.innerHTML = section.dataset.originalHtml;
            
            // Check if section contains match
            const textContent = section.textContent.toLowerCase();
            if (textContent.includes(query)) {
                section.classList.remove('fade-out');
                matchCount++;
                
                // Recursively highlight match text inside child text nodes
                highlightTextInNode(section, query);
            } else {
                section.classList.add('fade-out');
            }
        });

        // If no matches found, display a friendly message
        if (matchCount === 0) {
            const noResultsCard = document.createElement('div');
            noResultsCard.className = 'no-results';
            noResultsCard.innerHTML = `
                <svg viewBox="0 0 24 24" width="48" height="48" class="text-purple">
                    <path fill="currentColor" d="M15.5 14h-.79l-.28-.27C15.41 12.59 16 11.11 16 9.5 16 5.91 13.09 3 9.5 3S3 5.91 3 9.5 5.91 16 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>
                </svg>
                <h3>No Matches Found</h3>
                <p>We couldn't find any results for "<strong>${escapeHtml(searchInput.value)}</strong>". Try checking the spelling or using different keywords.</p>
            `;
            docBody.appendChild(noResultsCard);
        }
    };

    // Debounced search for smoother user typing experience
    searchInput.addEventListener('input', () => {
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(performSearch, 150);
    });

    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        performSearch();
        searchInput.focus();
    });
});
