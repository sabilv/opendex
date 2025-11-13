// --- GLOBAL POKEDEX/UI VARIABLES ---
const apiUrlBase = "https://pokeapi.co/api/v2/";
const searchButton = document.getElementById('search-button');
const pokemonInput = document.getElementById('pokemon-input');
const resultsDiv = document.getElementById('results-card');
const loadState = document.getElementById('loading-state');
const triviaContent = document.getElementById('trivia-content');
const typeAdvantageResults = document.getElementById('type-advantage-results');
const typeSelect = document.getElementById('type-select');

// --- AUTOCOMPLETE VARIABLES ---
const autocompleteResults = document.getElementById('autocomplete-results');
let pokemonNamesList = []; 

// --- LIST AND FILTER VARIABLES ---
const MAX_CREATURES = 1025; // Limit the fetch for stability

// --- GEMINI API CONFIG ---
// API key should be provided by the runtime environment for canvas.
const apiKey = ""; 
const apiUrlBaseGemini = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent";

// --- MODAL REFERENCES ---
const modal = document.getElementById('gemini-modal');
const modalTitle = document.getElementById('modal-title');
const modalBody = document.getElementById('modal-body');
const modalCitations = document.getElementById('modal-citations');
const citationList = document.getElementById('citation-list');

// --- REGIONAL THEME MAPPING ---
const regionalThemes = {
    'generation-i': 'bg-red-100', 'generation-ii': 'bg-yellow-100', 'generation-iii': 'bg-blue-100', 
    'generation-iv': 'bg-indigo-100', 'generation-v': 'bg-gray-200', 'generation-vi': 'bg-pink-100', 
    'generation-vii': 'bg-amber-100', 'generation-viii': 'bg-teal-100', 'generation-ix': 'bg-green-100', 
    'default': 'bg-gray-100'
};


// --- CORE UI FUNCTIONS ---

/**
 * Shows a welcoming message when the app initially loads.
 */
function displayInitialWelcome() {
    resultsDiv.innerHTML = `
        <div class="w-full p-8 bg-blue-50 border-l-4 border-blue-500 text-blue-800 rounded-xl shadow-lg text-center">
            <h3 class="text-2xl font-bold mb-3">Welcome to OpenDex!</h3>
            <p class="text-lg">Use the search bar above to look up any Creature ID or Name.</p>
            <p class="text-sm mt-2 text-gray-600">This tool provides real-time stats, type advantages, and AI-generated lore/strategy.</p>
        </div>
    `;
    // Reset to default theme on startup
    setRegionalTheme('default');
    // Initialize Type Checker with a default type
    fetchTypeAdvantages('normal');
}

/**
 * Dynamically sets the body background based on the creature's debut region.
 */
function setRegionalTheme(genName) {
    const themeClass = regionalThemes[genName] || regionalThemes['default'];
    
    Object.values(regionalThemes).forEach(cls => {
        document.body.classList.remove(cls);
    });
    
    document.body.classList.add(themeClass);
}

function showModal(title, content) {
    modalTitle.textContent = title;
    modalBody.innerHTML = content;
    modalCitations.classList.add('hidden');
    citationList.innerHTML = '';
    modal.classList.remove('hidden');
}

window.closeModal = function() {
    modal.classList.add('hidden');
    modalBody.textContent = '';
    citationList.innerHTML = '';
    modalCitations.classList.add('hidden');
}

/**
 * CRITICAL SECURITY FIX: Use DOMPurify to clean all generated HTML before insertion.
 */
function sanitizeAndRender(markdownText) {
    // 1. Convert Markdown to HTML using the 'marked' library
    // We use window.marked here since the script is loaded globally
    const unsafeHTML = window.marked.parse(markdownText);
    
    // 2. Sanitize the HTML using DOMPurify
    // This is crucial to prevent Stored XSS from AI-generated content.
    // We use window.DOMPurify here since the script is loaded globally
    const safeHTML = window.DOMPurify.sanitize(unsafeHTML, { USE_PROFILES: { html: true } }); 
    
    // 3. Render the safe HTML
    modalBody.innerHTML = safeHTML;
}

// --- POKEAPI UTILITIES ---

/**
 * Extracts the ID number from a PokeAPI URL.
 */
window.getPokemonIdFromUrl = function(url) {
    if (!url) return null;
    const parts = url.split('/');
    return parts[parts.length - 2];
}

// --- AUTOCOMPLETE FUNCTIONS ---
async function fetchPokemonNames() {
    try {
        const response = await fetch(`${apiUrlBase}pokemon?limit=${MAX_CREATURES}`);
        if (!response.ok) throw new Error("Failed to fetch creature list for autocompletion.");
        const data = await response.json();
        
        pokemonNamesList = data.results.map(pokemon => ({
            name: pokemon.name,
            id: getPokemonIdFromUrl(pokemon.url)
        }));
        
        console.log(`Autocompletion list loaded with ${pokemonNamesList.length} names.`);
    } catch (error) {
        console.error("Autocompletion initialization failed:", error);
    }
}

function filterNames(query) {
    if (!query) return [];
    const lowerCaseQuery = query.toLowerCase();
    return pokemonNamesList
        .filter(item => item.name.startsWith(lowerCaseQuery))
        .slice(0, 10);
}

function renderSuggestions(matches) {
    autocompleteResults.innerHTML = '';
    if (matches.length === 0 || pokemonInput.value.trim() === '') {
        autocompleteResults.classList.add('hidden');
        return;
    }

    matches.forEach(item => {
        const spriteUrl = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/${item.id}.png`;
        const itemElement = document.createElement('div');
        itemElement.className = 'flex items-center p-2 cursor-pointer capitalize text-gray-700 hover:bg-red-100 transition duration-100 border-b border-gray-100 last:border-b-0';
        
        itemElement.innerHTML = `
            <img 
                src="${spriteUrl}" 
                alt="${item.name} icon" 
                class="w-8 h-8 mr-3 flex-shrink-0"
                onerror="this.style.display='none'"
            />
            <span>#${item.id} - ${item.name}</span>
        `;
        
        itemElement.onclick = () => {
            pokemonInput.value = item.name;
            autocompleteResults.classList.add('hidden');
            fetchPokemon(item.name);
        };
        autocompleteResults.appendChild(itemElement);
    });

    autocompleteResults.classList.remove('hidden');
}

const handleInput = () => {
    const query = pokemonInput.value.trim();
    if (query.length > 0 && isNaN(query)) { 
        const matches = filterNames(query);
        renderSuggestions(matches);
    } else {
        autocompleteResults.classList.add('hidden');
    }
};

document.addEventListener('click', (e) => {
    if (e.target !== pokemonInput && !autocompleteResults.contains(e.target)) {
        autocompleteResults.classList.add('hidden');
    }
});

// --------------------------------------------------------------------------------
// --- LOCAL STORAGE CACHE UTILITIES (NEWLY ADDED) ---
// --------------------------------------------------------------------------------

const CACHE_PREFIX = 'opendex_v1_';
const CACHE_EXPIRY_MS = 24 * 60 * 60 * 1000; // 24 hours

function getCacheKey(query) {
    return `${CACHE_PREFIX}${query.toLowerCase()}`;
}

function getCachedData(query) {
    const key = getCacheKey(query);
    const cachedItem = localStorage.getItem(key);
    
    if (cachedItem) {
        try {
            const data = JSON.parse(cachedItem);
            const now = new Date().getTime();
            
            // Check for expiry
            if (now < data.timestamp + CACHE_EXPIRY_MS) {
                console.log(`[Cache] HIT for ${query}. Returning cached data.`);
                return data.value;
            } else {
                console.log(`[Cache] EXPIRED for ${query}. Deleting old data.`);
                localStorage.removeItem(key); // Remove expired item
            }
        } catch (e) {
            console.error("[Cache] Error parsing cached data:", e);
            localStorage.removeItem(key); // Clear corrupted cache
        }
    }
    return null; // Cache Miss
}

function cacheData(query, data) {
    const key = getCacheKey(query);
    const itemToCache = {
        value: data,
        timestamp: new Date().getTime()
    };
    try {
        localStorage.setItem(key, JSON.stringify(itemToCache));
        console.log(`[Cache] WRITE successful for ${query}.`);
    } catch (e) {
        // This is important: LocalStorage limit reached
        console.warn("[Cache] LocalStorage quota exceeded, unable to cache:", e);
    }
}

// --------------------------------------------------------------------------------
// --- POKEDEX DATA RENDERING ---
// --------------------------------------------------------------------------------

function getTypeIconSVG(typeName) {
    const types = {
        normal: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/><circle cx="12" cy="12" r="3"/></svg>`, 
        fire: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M13.5 1.49c-1.3-.77-3.23-.77-4.53 0L7.5 3.39c-.58.35-.91.99-.91 1.66V15c0 1.1-.9 2-2 2h-1c-1.1 0-2 .9-2 2v1c0 1.1.9 2 2 2h14c1.1 0 2-.9 2-2v-1c0-1.1-.9-2-2-2h-1c-1.1 0-2-.9-2-2V5.05c0-.67-.33-1.31-.91-1.66l-1.47-1.9zM12 20c-1.1 0-2-.9-2-2s.9-2 2-2 2 .9 2 2-.9 2-2 2zm-5-3h10c1.1 0 2-.9 2-2V5.05c0-.67-.33-1.31-.91-1.66l-1.47-1.9c-1.3-.77-3.23-.77-4.53 0L7.5 3.39c-.58.35-.91.99-.91 1.66V15c0 1.1.9 2 2 2z"/></svg>`, 
        water: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-7.07 17.07l7.07 3.53 7.07-3.53A10 10 0 0 0 12 2zm0 18.25L4.75 14.92A8 8 0 1 1 12 20.25zM12 18c-3.31 0-6-2.69-6-6s2.69-6 6-6 6 2.69 6 6-2.69 6-6 6zm0-10c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3z"/></svg>`, 
        electric: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M13 14h-2V6h2v8zm-2 2h2v2h-2zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8z"/></svg>`, 
        grass: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zM12 6c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zM12 14c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3z"/></svg>`, 
        ice: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zM13 12h-2V7h2v5zm-2 2h2v2h-2zm2-10V4h-2v2h2z"/></svg>`, 
        fighting: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M18 7h-5c-1.1 0-2 .9-2 2v2H5c-1.1 0-2 .9-2 2v2c0 1.1.9 2 2 2h6c1.1 0 2-.9 2-2v-2h5c1.1 0 2-.9 2-2V9c0-1.1-.9-2-2-2zM9 15H5v-2h4v2zm10 0h-5v-2h5v2zM12 3L6 9h4v2h4V9h4L12 3z"/></svg>`, 
        poison: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zM9 12c0 1.66 1.34 3 3 3s3-1.34 3-3V7c0-1.66-1.34-3-3-3s-3 1.34-3 3v5zm3-5h2v5h-2V7zm-2 5h2v2h-2z"/></svg>`, 
        ground: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zM8 17c0 .55.45 1 1 1h6c.55 0 1-.45 1-1v-4c0-.55-.45-1-1-1H9c-.55 0-1 .45-1 1v4z"/></svg>`, 
        flying: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M10 19h4v-3h-4v3zm-3 0h3v-3H7v3zm-3 0h3v-3H4v3zM14 5h-4V2h4v3zm4 0h-4V2h4v3zm4 0h-4V2h4v3zM22 7v7h-2V7h2zm-2 9v2h2v-2h-2zm-2 0h-2v2h2v-2zm-2-2v4h-2v-4h2zm-2-2v4h-2v-4h2zm-2-2v4h-2v-4h2zm-2-2v4h-2v-4h2zM2 7v7h-2V7h2zm2 9v2H2v-2h2zm2 0h-2v2h2v-2zm2-2v4h-2v-4h2zm2-2v4h-2v-4h2zm2-2v4h-2v-4h2zm2-2v4h-2v-4h2zM2 5h2V2H2v3z"/></svg>`, 
        psychic: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zm-2-7h4c.55 0 1-.45 1-1s-.45-1-1-1h-4c-.55 0-1 .45-1 1s.45 1 1 1z"/></svg>`, 
        bug: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M19 8h-4v2h4V8zM5 8h4v2H5V8zm12 5h-2v2h2v-2zm-8 0h-2v2h2v-2zm8 4h-2v2h2v-2zm-8 0h-2v2h2v-2zM12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zM12 6c-2.76 0-5 2.24-5 5s2.24 5 5 5 5-2.24 5-5-2.24-5-5-5zM12 14c-1.66 0-3-1.34-3-3s1.34-3 3-3 3 1.34 3 3-1.34 3-3 3z"/></svg>`, 
        rock: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zM15 15H9v-2h6v2zm-6-4h6v-2H9v2z"/></svg>`, 
        ghost: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zM9 12c0 1.66 1.34 3 3 3s3-1.34 3-3V7c0-1.66-1.34-3-3-3s-3 1.34-3 3v5zm3-5h2v5h-2V7zm-2 5h2v2h-2z"/></svg>`, 
        dragon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zM15 14h-6v-4h6v4zm-6-6h6V5H9v3z"/></svg>`, 
        steel: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zM12 16c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4z"/></svg>`, 
        fairy: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zM12 16c-2.21 0-4-1.79-4-4s1.79-4 4-4 4 1.79 4 4-1.79 4-4 4zm4-7h-4V5h4v4zm-4 4h-4v4h4v-4z"/></svg>`, 
        dark: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm0 18c-4.41 0-8-3.59-8-8s3.59-8 8-8 8 3.59 8 8-3.59 8-8 8zM9 12c0 1.66 1.34 3 3 3s3-1.34 3-3V7c0-1.66-1.34-3-3-3s-3 1.34-3 3v5zm3-5h2v5h-2V7zm-2 5h2v2h-2z"/></svg>`, 
    };
    const svgPath = types[typeName.toLowerCase()] || types['normal']; 
    return `<span class="w-4 h-4 mr-1 inline-block align-middle">${svgPath}</span>`;
}

function getTypeColor(type) {
    const colors = {
        normal: 'bg-gray-400 text-gray-900', fire: 'bg-red-500 text-white', water: 'bg-blue-500 text-white',
        electric: 'bg-yellow-400 text-gray-900', grass: 'bg-green-500 text-white', ice: 'bg-blue-300 text-gray-900',
        fighting: 'bg-red-700 text-white', poison: 'bg-purple-600 text-white', ground: 'bg-yellow-600 text-white',
        flying: 'bg-indigo-400 text-white', psychic: 'bg-pink-500 text-white', bug: 'bg-lime-500 text-gray-900',
        rock: 'bg-yellow-700 text-white', ghost: 'bg-indigo-700 text-white', dragon: 'bg-blue-700 text-white',
        steel: 'bg-gray-500 text-white', fairy: 'bg-pink-300 text-gray-900', dark: 'bg-gray-800 text-white',
    };
    return colors[type] || 'bg-gray-200 text-gray-700';
}

function getColorClassName(colorName) {
    const colors = {
        'black': 'text-gray-900', 'blue': 'text-blue-700', 'brown': 'text-amber-700',
        'gray': 'text-gray-600', 'green': 'text-green-700', 'pink': 'text-pink-600',
        'purple': 'text-purple-700', 'red': 'text-red-700', 'white': 'text-gray-500',
        'yellow': 'text-yellow-600'
    };
    return colors[colorName] || 'text-red-700'; 
}

function renderTypeTags(typeList) {
    if (!typeList || typeList.length === 0) {
        return `<span class="text-xs text-gray-500 italic">None</span>`;
    }
    return typeList.map(type => 
        `<span class="type-tag capitalize flex items-center ${getTypeColor(type.name)}">${getTypeIconSVG(type.name)} ${type.name}</span>`
    ).join('');
}

function parseEvolutionChain(chain, evolutionLine = []) {
    if (!chain) return evolutionLine;
    const speciesName = chain.species.name;
    const speciesUrl = chain.species.url;
    const id = getPokemonIdFromUrl(speciesUrl);
    
    let evolutionDetails = null;
    if (chain.evolution_details && chain.evolution_details.length > 0) {
        evolutionDetails = chain.evolution_details[0]; 
    }

    evolutionLine.push({ name: speciesName, id: id, details: evolutionDetails });

    if (chain.evolves_to && chain.evolves_to.length > 0) {
        parseEvolutionChain(chain.evolves_to[0], evolutionLine);
    }
    return evolutionLine;
}

function renderEvolutionChain(evolutionLine) {
    if (!evolutionLine || evolutionLine.length <= 1) {
         return `<p class="text-gray-500 italic mt-4 text-center p-4 bg-gray-50 rounded-lg">This creature has no evolution chain data available.</p>`;
    }

    let chainHtml = '<div class="flex flex-wrap lg:flex-nowrap justify-center items-center py-4 space-x-2 lg:space-x-4">';
    
    for (let i = 0; i < evolutionLine.length; i++) {
        const stage = evolutionLine[i];
        
        if (i > 0) {
             const detail = stage.details;
             let condition = detail.min_level ? `Lvl ${detail.min_level}` : 
                             detail.item ? detail.item.name.replace('-', ' ') :
                             detail.trigger.name === 'trade' ? "Trade" :
                             "Special";
            
            chainHtml += `
                <div class="flex flex-col items-center text-red-600 my-4 lg:my-0">
                    <svg class="w-8 h-8 evolution-arrow" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 8l4 4m0 0l-4 4m4-4H3"></path></svg>
                    <span class="text-xs font-bold text-gray-700 mt-1 capitalize p-1 bg-red-100 rounded-lg shadow-sm">${condition}</span>
                </div>
            `;
        }

        const spriteUrl = `https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/other/official-artwork/${stage.id}.png`;
        
        chainHtml += `
            <div 
                class="flex flex-col items-center mx-1 my-2 min-w-[70px] cursor-pointer hover:bg-blue-100 rounded-xl p-1 transition duration-150 active:scale-95"
                onclick="fetchPokemon('${stage.name}')" 
                title="Click to view ${stage.name}"
            >
                <img 
                    src="${spriteUrl}" 
                    alt="${stage.name}" 
                    class="w-20 h-20 object-contain"
                    onerror="this.onerror=null; this.src='https://placehold.co/80x80/cccccc/333333?text=#${stage.id}';"
                />
                <p class="capitalize font-semibold text-sm mt-1">${stage.name}</p>
            </div>
        `;
    }
    
    chainHtml += '</div>';
    return chainHtml;
}

function getLocationInfo(locationData) {
    if (!locationData || locationData.length === 0) {
        return `<span class="text-gray-500 italic">Not found in any common encounter areas.</span>`;
    }

    const uniqueAreas = new Set();
    locationData.forEach(encounter => {
        const areaName = encounter.location_area.name.replace(/-/g, ' ').split(' ')
            .map(word => word.charAt(0).toUpperCase() + word.slice(1))
            .join(' ');
        uniqueAreas.add(areaName);
    });

    const areas = Array.from(uniqueAreas);
    const count = areas.length;
    
    const displayAreas = areas.slice(0, 3).join(', ');
    const moreText = count > 3 ? ` (and ${count - 3} more areas)` : '';

    return `<span class="text-gray-800">${displayAreas}${moreText}</span>`;
}

function renderPokemonData(pokemon, speciesData, locationData, evolutionLine) {
    const pokemonColorName = speciesData.color ? speciesData.color.name : 'N/A';
    const pokemonShape = speciesData.shape ? speciesData.shape.name : 'N/A';
    const pokemonHabitat = speciesData.habitat ? speciesData.habitat.name : 'N/A';
    const formName = pokemon.forms[0] ? pokemon.forms[0].name : 'N/A';
    
    const genusEntry = speciesData.genera.find(g => g.language.name === 'en');
    const speciesCategory = genusEntry ? genusEntry.genus : 'N/A';
    
    const allAbilities = pokemon.abilities.map(a => a.ability.name.replace('-', ' '));
    const allTypes = pokemon.types.map(t => t.type.name);
    const allStats = pokemon.stats.map(s => `${s.stat.name.replace('-', ' ')}: ${s.base_stat}`);

    const colorClass = getColorClassName(pokemonColorName);
    const cryUrl = pokemon.cries.latest;
    const debutGen = speciesData.generation.name.replace('generation-', 'Gen ').toUpperCase();
    const locationInfoHtml = getLocationInfo(locationData);
    
    const typesHtml = pokemon.types.map(t =>
        `<span class="px-3 py-1 text-sm font-semibold rounded-full shadow-inner ${getTypeColor(t.type.name)}">${getTypeIconSVG(t.type.name)} ${t.type.name.toUpperCase()}</span>`
    ).join('');

    const abilitiesHtml = pokemon.abilities.map(a =>
        `<li class="capitalize text-gray-800"><span class="font-medium">${a.ability.name.replace('-', ' ')}</span>${a.is_hidden ? '<span class="text-xs text-blue-500 ml-1">(Hidden)</span>' : ''}</li>`
    ).join('');
    
    const statsHtml = pokemon.stats.map(s => {
        const statName = s.stat.name.replace('special-attack', 'Sp. Atk').replace('special-defense', 'Sp. Def').replace('attack', 'Atk').replace('defense', 'Def').replace('speed', 'Spd');
        const colorClassStat = s.base_stat >= 100 ? 'text-green-600' : 'text-gray-800';
        const effortText = s.effort > 0 ? `<span class="text-xs text-yellow-600 ml-1">(${s.effort} EV)</span>` : '';
        return `
            <div class="flex justify-between items-center text-sm">
                <span class="font-medium capitalize">${statName}</span>
                <span class="font-extrabold ${colorClassStat}">${s.base_stat}</span>
                ${effortText}
            </div>
        `;
    }).join('');
    const totalStats = pokemon.stats.reduce((acc, stat) => acc + stat.base_stat, 0);

    setRegionalTheme(speciesData.generation.name);
    const primaryType = pokemon.types[0].type.name;
    // Update type checker panel with the primary type of the creature being viewed
    document.getElementById('type-select').value = primaryType;
    fetchTypeAdvantages(primaryType); 
    
    const llmButtonsVisible = apiKey && apiKey.trim() !== "";
    
    let llmButtonsHtml = '';
    if (llmButtonsVisible) {
        llmButtonsHtml = `
            <button 
                id="strategy-button"
                onclick="generateStrategy('${pokemon.name}', [${allStats.map(s => `'${s}'`).join(', ')}], [${allTypes.map(t => `'${t}'`).join(', ')}], [${allAbilities.map(a => `'${a}'`).join(', ')}])" 
                class="flex items-center justify-center space-x-1 px-3 py-2 bg-green-500 text-white font-semibold rounded-full shadow-md hover:bg-green-600 transition duration-150 active:scale-95 text-sm whitespace-nowrap"
                aria-label="Get Competitive Strategy"
            >
                <span>✨ Strategy</span>
            </button>
            <button 
                id="lore-button"
                onclick="generateLore('${pokemon.name}', '${speciesCategory}', '${pokemonColorName}')" 
                class="flex items-center justify-center space-x-1 px-3 py-2 bg-pink-500 text-white font-semibold rounded-full shadow-md hover:bg-pink-600 transition duration-150 active:scale-95 text-sm whitespace-nowrap"
                aria-label="Generate Creative Lore"
            >
                <span>✨ Lore</span>
            </button>
        `;
    }

    resultsDiv.innerHTML = `
        <div id="pokemon-card" class="flex flex-col bg-white p-6 sm:p-8 rounded-xl shadow-2xl transition duration-300 hover:shadow-red-300 w-full min-h-[300px]">
            <div class="flex flex-col lg:flex-row items-stretch border-b border-gray-200 pb-6 mb-6">
                <div class="w-full lg:w-1/3 flex flex-col items-center p-4 border-b lg:border-b-0 lg:border-r border-gray-200">
                    <img 
                        src="${pokemon.sprites.other["official-artwork"].front_default}" 
                        alt="${pokemon.name}" 
                        class="w-36 h-36 sm:w-48 sm:h-48 object-contain filter drop-shadow-lg"
                        onerror="this.onerror=null; this.src='https://placehold.co/200x200/cccccc/333333?text=No+Art';"
                    >
                    <h2 class="text-3xl sm:text-4xl font-extrabold capitalize ${colorClass} mt-4">${pokemon.name}</h2>
                    <p class="text-lg sm:text-xl font-mono text-gray-500 mt-1 mb-4">#${pokemon.id}</p>
                    
                    <div class="flex flex-wrap justify-center gap-3">
                        <button 
                            onclick="playCry('${cryUrl}')" 
                            class="flex items-center justify-center space-x-2 px-3 py-2 bg-blue-500 text-white font-semibold rounded-full shadow-md hover:bg-blue-600 transition duration-150 active:scale-95 text-sm"
                            aria-label="Play Creature Cry"
                        >
                            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1V9a1 1 0 011-1h1.586l3.293-3.293a1 1 0 011.414 0l9 9a1 1 0 010 1.414l-9 9a1 1 0 01-1.414 0l-3.293-3.293z"></path></svg>
                            <span>Cry</span>
                        </button>

                        ${llmButtonsHtml}
                        
                    </div>
                    
                </div>

                <div class="w-full lg:w-2/3 lg:pl-8 mt-6 lg:mt-0">
                    
                    <div class="mb-6">
                        <p class="font-bold text-lg text-gray-700 mb-2">Type(s)</p>
                        <div class="flex flex-wrap gap-2">${typesHtml}</div>
                    </div>

                    <div class="mb-6 border-y border-gray-200 py-4">
                        <p class="font-bold text-lg text-gray-700 mb-2">General Info</p>
                        <div class="grid grid-cols-2 gap-y-1 gap-x-4 text-sm">
                            <div><span class="font-medium text-red-700">Category:</span> <span class="font-semibold text-gray-800 capitalize">${speciesCategory}</span></div>
                            <div><span class="font-medium text-red-700">Color:</span> <span class="font-semibold text-gray-800 capitalize">${pokemonColorName}</span></div>
                            <div><span class="font-medium text-red-700">Shape:</span> <span class="font-semibold text-gray-800 capitalize">${pokemonShape}</span></div>
                            <div><span class="font-medium text-red-700">Habitat:</span> <span class="font-semibold text-gray-800 capitalize">${pokemonHabitat.replace('-', ' ')}</span></div>
                            <div><span class="font-medium text-red-700">Primary Form:</span> <span class="font-semibold text-gray-800 capitalize">${formName.replace('-', ' ')}</span></div>
                            <div><span class="font-medium text-red-700">Debut:</span> <span class="font-semibold text-gray-800">${debutGen}</span></div>
                        </div>
                        <div class="mt-2 text-sm">
                            <p><span class="font-medium text-red-700">Encounter Areas:</span> ${locationInfoHtml}</p>
                        </div>
                    </div>

                    <div class="mb-6">
                        <p class="font-bold text-lg text-gray-700 mb-2">Abilities</p>
                        <ul class="space-y-1 list-none pl-0">${abilitiesHtml}</ul>
                    </div>
                    
                    <div>
                        <p class="font-bold text-lg text-gray-700 mb-2">Base Stats (<span class="text-red-600 font-extrabold">${totalStats}</span> Total)</p>
                        <div class="grid grid-cols-2 gap-3 p-3 bg-gray-50 rounded-lg border">
                            ${statsHtml}
                        </div>
                    </div>
                    
                </div>
            </div>

            <div class="w-full pt-4">
                <h3 class="text-xl font-bold text-gray-800 border-b pb-2 mb-4">Evolution Chain</h3>
                ${renderEvolutionChain(evolutionLine)}
            </div>
        </div>
    `;
}

// --- LLM API CALLS (Logic remains the same, leveraging sanitizeAndRender) ---

async function callGeminiApi(userQuery, systemPrompt, useGrounding = false) {
    if (!apiKey || apiKey.trim() === "") {
         return { error: "Gemini API Key is not configured. Please set the 'apiKey' variable in the code." };
    }

    const url = `${apiUrlBaseGemini}?key=${apiKey}`;
    const maxRetries = 3;
    let delay = 1000;

    const payload = {
        contents: [{ parts: [{ text: userQuery }] }],
        systemInstruction: { parts: [{ text: systemPrompt }] },
    };

    if (useGrounding) {
        payload.tools = [{ "google_search": {} }];
    }

    for (let i = 0; i < maxRetries; i++) {
        try {
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (response.status === 429 && i < maxRetries - 1) {
                await new Promise(resolve => setTimeout(resolve, delay));
                delay *= 2; 
                continue; 
            }

            if (!response.ok) {
                throw new Error(`Gemini API HTTP Error: ${response.status} ${response.statusText}`);
            }

            const result = await response.json();
            const candidate = result.candidates?.[0];

            if (!candidate || !candidate.content?.parts?.[0]?.text) {
                if (candidate && candidate.finishReason) {
                    return { text: `Generation blocked due to reason: ${candidate.finishReason}. Try a different query.`, sources: [] };
                }
                throw new Error("Received empty or malformed response from Gemini API.");
            }

            const text = candidate.content.parts[0].text;
            
            let sources = [];
            const groundingMetadata = candidate.groundingMetadata;
            if (useGrounding && groundingMetadata && groundingMetadata.groundingAttributions) {
                sources = groundingMetadata.groundingAttributions
                    .map(attribution => ({
                        uri: attribution.web?.uri,
                        title: attribution.web?.title,
                    }))
                    .filter(source => source.uri && source.title);
            }

            return { text, sources };

        } catch (error) {
            if (i === maxRetries - 1) throw error; 
            await new Promise(resolve => setTimeout(resolve, delay));
            delay *= 2; 
        }
    }
    return { error: "Gemini API call failed after multiple retries." };
}

window.generateStrategy = async function(pokemonName, stats, types, abilities) {
    showModal(`✨ Competitive Strategy for ${pokemonName}`, `
        <div class="flex flex-col items-center p-4">
            <div class="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-500 mb-3"></div>
            <p class="font-semibold text-blue-600">Analyzing data and searching the competitive meta...</p>
            <p class="text-sm text-gray-500 mt-1">This uses Google Search grounding for up-to-date advice.</p>
        </div>
    `);
    
    const systemPrompt = "Act as a world-class Pokémon competitive battle analyst. Provide a detailed, concise, single-paragraph summary of the best role, suggested move set (4 moves), optimal item, and recommended ability/nature for the Pokémon described. Focus on the current competitive format (e.g., VGC or Smogon). Use Markdown formatting.";
    const userQuery = `Analyze the Pokémon ${pokemonName}. Stats: ${stats}. Types: ${types.join(', ')}. Abilities: ${abilities.join(', ')}. What is the best competitive strategy and build?`;
    
    try {
        const result = await callGeminiApi(userQuery, systemPrompt, true);
        
        if (result.error) {
             modalBody.innerHTML = `<p class="text-red-500 font-bold">Error: Could not generate competitive strategy.</p><p class="text-sm">${result.error}</p>`;
             return;
        }

        sanitizeAndRender(result.text);

        if (result.sources && result.sources.length > 0) {
            citationList.innerHTML = result.sources.map(s => 
                `<li><a href="${s.uri}" target="_blank" class="text-blue-500 hover:underline">${s.title}</a></li>`
            ).join('');
            modalCitations.classList.remove('hidden');
        }
    } catch (error) {
        modalBody.innerHTML = `<p class="text-red-500 font-bold">Error: Could not generate competitive strategy.</p><p class="text-sm">${error.message}</p>`;
        console.error(error);
    }
}

window.generateLore = async function(pokemonName, category, color) {
    showModal(`✨ Lore: The Tale of ${pokemonName}`, `
        <div class="flex flex-col items-center p-4">
            <div class="animate-pulse rounded-full h-10 w-10 bg-pink-500/50 border-white mb-3"></div>
            <p class="font-semibold text-pink-600">A legendary tale is being whispered...</p>
            <p class="text-sm text-gray-500 mt-1">This is a creative generation based on the creature's attributes.</p>
        </div>
    `);
    
    const systemPrompt = "Act as a seasoned Pokémon Professor and storyteller. Generate a short, fictional, imaginative backstory or extended lore (around 3-4 sentences max) for the provided Pokémon. Focus on its type, color, and species category to make the tale unique and evocative. Do not mention stats or abilities. Use Markdown formatting.";
    const userQuery = `Generate a lore snippet for the Pokémon named ${pokemonName}, the ${category} Pokémon, which is colored ${color}.`;
    
    try {
        const result = await callGeminiApi(userQuery, systemPrompt, false);
        
        if (result.error) {
             modalBody.innerHTML = `<p class="text-red-500 font-bold">Error: Could not generate lore.</p><p class="text-sm">${result.error}</p>`;
             return;
        }
        
        sanitizeAndRender(result.text);
    } catch (error) {
        modalBody.innerHTML = `<p class="text-red-500 font-bold">Error: Could not generate lore.</p><p class="text-sm">${error.message}</p>`;
        console.error(error);
    }
}

// --------------------------------------------------------------------------------
// --- MAIN SEARCH LOGIC (MODIFIED FOR CACHING) ---
// --------------------------------------------------------------------------------

function displayError(message) {
    resultsDiv.innerHTML = `
        <div class="w-full p-6 bg-red-100 border-l-4 border-red-500 text-red-700 rounded-xl shadow-lg">
            <p class="font-bold mb-1">Lookup Failed</p>
            <p>${message}</p>
        </div>
    `;
    setRegionalTheme('default');
}

window.fetchPokemon = async function(query) {
    resultsDiv.innerHTML = '';
    loadState.classList.remove('hidden');
    searchButton.disabled = true;
    autocompleteResults.classList.add('hidden');
    
    const safeQuery = query.toLowerCase().trim();

    if (!safeQuery) {
        displayError("Please enter a Creature ID or Name.");
        loadState.classList.add('hidden');
        searchButton.disabled = false;
        return;
    }
    
    pokemonInput.value = safeQuery;

    // --- CACHE CHECK START (New Logic) ---
    const cachedResult = getCachedData(safeQuery);
    if (cachedResult) {
        // CACHE HIT: Render immediately
        try {
            const { pokemonData, speciesData, locationData, evolutionChain } = cachedResult;
            renderPokemonData(pokemonData, speciesData, locationData, evolutionChain);
            loadState.classList.add('hidden');
            searchButton.disabled = false;
            return;
        } catch (error) {
            console.error("Error rendering cached data:", error);
            // If rendering fails, fall through to fetch from API
            localStorage.removeItem(getCacheKey(safeQuery));
        }
    }
    // --- CACHE CHECK END ---

    try {
        // --- 1. Fetch Pokémon Data ---
        let response = await fetch(`${apiUrlBase}pokemon/${safeQuery}`);
        if (!response.ok) {
            if (response.status === 404) {
                throw new Error(`Creature "${query}" was not found. Please double-check the ID or spelling.`);
            } else {
                throw new Error(`API Error: HTTP status ${response.status}.`);
            }
        }
        const pokemonData = await response.json();

        // --- 2. Fetch Species Data ---
        response = await fetch(pokemonData.species.url);
        if (!response.ok) throw new Error("Failed to fetch species data.");
        const speciesData = await response.json();

        // --- 3. Fetch Evolution Chain Data ---
        response = await fetch(speciesData.evolution_chain.url);
        if (!response.ok) throw new Error("Failed to fetch evolution chain data.");
        const evolutionData = await response.json();
        
        // --- 4. Fetch Location Data ---
        let responseLocation = await fetch(pokemonData.location_area_encounters);
        const locationData = responseLocation.ok ? await responseLocation.json() : [];

        // --- 5. Parse and Render ---
        const evolutionChain = parseEvolutionChain(evolutionData.chain);
        
        // --- CACHE WRITE START (New Logic) ---
        const dataToCache = { pokemonData, speciesData, locationData, evolutionChain };
        cacheData(safeQuery, dataToCache);
        // --- CACHE WRITE END ---

        renderPokemonData(pokemonData, speciesData, locationData, evolutionChain);

    } catch (error) {
        console.error('Fetch error:', error);
        const errorMessage = typeof error === 'string' ? error : error.message || 'An unexpected error occurred.';
        displayError(errorMessage);
    } finally {
        loadState.classList.add('hidden');
        searchButton.disabled = false;
    }
}

// --- OTHER UTILITIES (Trivia and Type Checker) ---

window.fetchRandomTrivia = async function() {
    const triviaButton = document.getElementById('trivia-button');
    triviaButton.disabled = true;
    triviaContent.innerHTML = '<p class="text-gray-500 italic">Finding new trivia...</p>';

    try {
        const randomId = Math.floor(Math.random() * 1000) + 1; 
        
        let response = await fetch(`${apiUrlBase}pokemon-species/${randomId}`);
        if (!response.ok) throw new Error("Failed to fetch trivia species data.");
        const speciesData = await response.json();

        response = await fetch(`${apiUrlBase}pokemon/${randomId}`);
        if (!response.ok) throw new Error("Failed to fetch trivia pokemon data.");
        const pokemonData = await response.json();

        const flavorTexts = speciesData.flavor_text_entries.filter(entry => 
            entry.language.name === 'en'
        );
        
        let triviaText = 'No trivia found in English.';
        
        if (flavorTexts.length > 0) {
            const randomIndex = Math.floor(Math.random() * flavorTexts.length);
            triviaText = flavorTexts[randomIndex].flavor_text.replace(/\n/g, ' ').replace(/\f/g, ' ');
        }
        
        const spriteUrl = pokemonData.sprites.other["official-artwork"].front_default;
        const pokemonName = pokemonData.name;
        
        triviaContent.innerHTML = `
            <div class="flex items-start space-x-4">
                <img 
                    src="${spriteUrl}" 
                    alt="${pokemonName}" 
                    class="w-20 h-20 object-contain flex-shrink-0"
                    onerror="this.onerror=null; this.src='https://placehold.co/80x80/cccccc/333333?text=Art';"
                />
                <div>
                    <p class="text-lg font-extrabold capitalize text-red-700">${pokemonName} (#${randomId})</p>
                    <p class="mt-1 text-gray-700 italic">"${triviaText}"</p>
                    <button onclick="fetchPokemon('${pokemonName}')" class="text-sm text-blue-600 hover:text-blue-800 font-semibold underline mt-1">View Full Profile</button>
                </div>
            </div>
        `;

    } catch (error) {
        console.error('Trivia fetch error:', error);
        triviaContent.innerHTML = '<p class="text-red-500 font-semibold">Error: Could not load creature trivia.</p>';
    } finally {
        triviaButton.disabled = false;
    }
}

window.fetchTypeAdvantages = async function(typeName) {
    if (!typeName) return;

    typeAdvantageResults.innerHTML = '<p class="text-gray-500 text-sm italic">Loading advantages for ' + typeName + '...</p>';
    typeSelect.disabled = true;
    
    typeSelect.value = typeName.toLowerCase();

    try {
        const response = await fetch(`${apiUrlBase}type/${typeName}`);
        if (!response.ok) throw new Error(`Failed to fetch advantages for ${typeName}.`);
        const data = await response.json();
        
        const relations = data.damage_relations;

        typeAdvantageResults.innerHTML = `
            <div class="space-y-4">
                <div>
                    <p class="font-bold text-sm text-red-700 mb-1">Deals 2x Damage To:</p>
                    <div class="flex flex-wrap">${renderTypeTags(relations.double_damage_to)}</div>
                </div>
                <div>
                    <p class="font-bold text-sm text-yellow-700 mb-1">Deals 0.5x Damage To:</p>
                    <div class="flex flex-wrap">${renderTypeTags(relations.half_damage_to)}</div>
                </div>
                <div>
                    <p class="font-bold text-sm text-gray-700 mb-1">Deals 0x Damage To (Immune):</p>
                    <div class="flex flex-wrap">${renderTypeTags(relations.no_damage_to)}</div>
                </div>

                <div class="border-t pt-2 border-gray-200">
                    <p class="font-bold text-sm text-red-700 mb-1">Takes 2x Damage From:</p>
                    <div class="flex flex-wrap">${renderTypeTags(relations.double_damage_from)}</div>
                </div>
                <div>
                    <p class="font-bold text-sm text-yellow-700 mb-1">Takes 0.5x Damage From (Resistant):</p>
                    <div class="flex flex-wrap">${renderTypeTags(relations.half_damage_from)}</div>
                </div>
                <div>
                    <p class="font-bold text-sm text-gray-700 mb-1">Takes 0x Damage From (Immune):</p>
                    <div class="flex flex-wrap">${renderTypeTags(relations.no_damage_from)}</div>
                </div>
            </div>
        `;

    } catch (error) {
         console.error('Type advantage fetch error:', error);
         typeAdvantageResults.innerHTML = '<p class="text-red-500 text-sm italic">Failed to load type advantages.</p>';
    } finally {
        typeSelect.disabled = false;
    }
}

window.playCry = function(url) {
    if (url) {
        const audio = new Audio(url);
        audio.play().catch(e => console.error("Error playing cry:", e));
    } else {
        console.log("No cry URL available.");
    }
}


// --- Event Listeners and Initialization ---
document.addEventListener('DOMContentLoaded', () => {
    // 1. Load data necessary for autocompletion
    fetchPokemonNames();
    // 2. Load and display initial trivia
    fetchRandomTrivia();
    // 3. Show the welcome screen (NO default search)
    displayInitialWelcome(); 

    pokemonInput.addEventListener('input', handleInput);

    searchButton.addEventListener('click', () => {
        fetchPokemon(pokemonInput.value);
    });

    pokemonInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            fetchPokemon(pokemonInput.value);
        }
    });

    // --- PWA Service Worker Registration ---
    if ('serviceWorker' in navigator) {
        window.addEventListener('load', () => {
            navigator.serviceWorker.register('/sw.js') // Ensure sw.js is at the root
                .then((registration) => {
                    console.log('[Main] Service Worker registered successfully with scope:', registration.scope);
                })
                .catch((error) => {
                    console.error('[Main] Service Worker registration failed:', error);
                });
        });
    }
});