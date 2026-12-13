/**
 * menuHandlers.js - This file is part of the NOB web project.
 * 
 * Handles menu interactions including submenu toggles and the About modal.
 * 
 * Created: 02/2026
 * Authors: Pero & Github Copilot
 */

// Track if modal escape listener has been added
let modalEscapeListenerAdded = false;

/**
 * Initialize menu handlers for submenus and modals
 */
export function initializeMenuHandlers() {
    // Accordion headers: only one open at a time
    document.querySelectorAll('.acc > .acc-header').forEach(header => {
        header.addEventListener('click', () => toggleAccordion(header.parentElement));
    });

    // About link
    const aboutButton = document.getElementById('toggleAbout');
    if (aboutButton) {
        aboutButton.addEventListener('click', (e) => {
            e.preventDefault();
            showAboutModal();
        });
    }

    // Overlay helper opens in a new tab
    const overlayHelper = document.getElementById('toggleOverlayHelper');
    if (overlayHelper) {
        overlayHelper.addEventListener('click', (e) => {
            e.preventDefault();
            window.open('/overlay-helper.html', '_blank');
        });
    }

    // Campaign matcher opens in a new tab
    const campaignMatcher = document.getElementById('toggleCampaignMatcher');
    if (campaignMatcher) {
        campaignMatcher.addEventListener('click', (e) => {
            e.preventDefault();
            window.open('/campaign-matcher/', '_blank');
        });
    }

    // Add global Escape key listener for About modal (only once)
    if (!modalEscapeListenerAdded) {
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Escape') {
                const modal = document.getElementById('aboutModal');
                if (modal && modal.style.display === 'flex') {
                    modal.style.display = 'none';
                }
            }
        });
        modalEscapeListenerAdded = true;
    }
}

/**
 * Open or close one accordion, closing the others
 */
function toggleAccordion(accordion) {
    const shouldOpen = !accordion.classList.contains('open');
    document.querySelectorAll('.acc').forEach(acc => setAccordionState(acc, false));
    setAccordionState(accordion, shouldOpen);
}

/**
 * Apply the open/closed state to an accordion and its arrow
 */
function setAccordionState(accordion, open) {
    accordion.classList.toggle('open', open);
    const arrow = accordion.querySelector('.acc-arrow');
    if (arrow) {
        arrow.textContent = open ? '▾' : '▸';
    }
}

/**
 * Show the About modal with content from about.md
 */
function showAboutModal() {
    // Create modal if it doesn't exist
    let modal = document.getElementById('aboutModal');
    if (!modal) {
        modal = createAboutModal();
        document.body.appendChild(modal);
    }
    
    // Fetch and display content
    fetch('assets/about.md')
        .then(response => response.text())
        .then(markdown => {
            const modalContent = modal.querySelector('.about-modal-content');
            if (modalContent && typeof marked !== 'undefined') {
                modalContent.innerHTML = marked.parse(markdown);
            }
            modal.style.display = 'flex';
        })
        .catch(error => {
            console.error('Error loading about content:', error);
            const modalContent = modal.querySelector('.about-modal-content');
            if (modalContent) {
                modalContent.innerHTML = '<h2>About NOB Map Project</h2><p>Error loading content.</p>';
            }
            modal.style.display = 'flex';
        });
}

/**
 * Create the About modal structure
 */
function createAboutModal() {
    const modal = document.createElement('div');
    modal.id = 'aboutModal';
    modal.className = 'about-modal';
    
    modal.innerHTML = `
        <div class="about-modal-dialog">
            <div class="about-modal-header">
                <h2>About NOB Map Project</h2>
                <button class="about-modal-close" aria-label="Close">&times;</button>
            </div>
            <div class="about-modal-body">
                <div class="about-modal-content">
                    Loading...
                </div>
            </div>
        </div>
    `;
    
    // Close button handler
    const closeButton = modal.querySelector('.about-modal-close');
    if (closeButton) {
        closeButton.addEventListener('click', () => {
            modal.style.display = 'none';
        });
    }
    
    // Close on outside click
    modal.addEventListener('click', (e) => {
        if (e.target === modal) {
            modal.style.display = 'none';
        }
    });
    
    return modal;
}

/**
 * Export function to close submenus (for mobile menu integration)
 */
export function closeSubmenus() {
    closeAllSubmenus();
}
