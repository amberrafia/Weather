/**
 * Radar Map Component
 * Display interactive radar map with weather overlays
 */
class RadarMap {
    constructor() {
        this.map = null;
        this.containerId = null;
        this.radarLayers = new Map();
        this.isInitialized = false;
        this.animationInterval = null;
        this.isAnimating = false;
        this.currentLayerType = 'precipitation';
        this.lastUpdate = 0;
        
        // Default map options
        this.defaultOptions = {
            zoom: 10,
            minZoom: 3,
            maxZoom: 18,
            zoomControl: true,
            attributionControl: true
        };
    }

    /**
     * Initialize the radar map
     * @param {string} containerId - Container element ID
     * @param {number} lat - Initial latitude
     * @param {number} lon - Initial longitude
     * @param {number} zoom - Initial zoom level
     * @param {Object} options - Additional map options
     */
    initialize(containerId, lat, lon, zoom = 10, options = {}) {
        this.containerId = containerId;
        const container = document.getElementById(containerId);
        
        if (!container) {
            console.error(`Radar map container #${containerId} not found`);
            return false;
        }

        // Check if Leaflet is available
        if (typeof L === 'undefined') {
            console.error('Leaflet library not loaded');
            this.showError('Map library not available');
            return false;
        }

        try {
            // Merge options
            const mapOptions = { ...this.defaultOptions, ...options, center: [lat, lon], zoom };
            
            // Initialize Leaflet map
            this.map = L.map(containerId, mapOptions);

            // Add base tile layer
            this.addBaseTileLayer();

            // Add radar layers
            this.initializeRadarLayers();

            // Add map controls
            this.addMapControls();

            // Set up event listeners
            this.setupEventListeners();

            this.isInitialized = true;
            console.log('Radar map initialized successfully');
            
            // Load initial radar data
            this.updateRadarLayer();
            
            return true;

        } catch (error) {
            console.error('Error initializing radar map:', error);
            this.showError('Failed to initialize map');
            return false;
        }
    }

    /**
     * Add base tile layer to the map
     */
    addBaseTileLayer() {
        const baseLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 19
        });
        
        baseLayer.addTo(this.map);
    }

    /**
     * Initialize radar overlay layers
     */
    initializeRadarLayers() {
        const apiKey = CONFIG.API.OPENWEATHER.KEY;
        
        // Precipitation layer
        const precipitationLayer = L.tileLayer(
            `https://tile.openweathermap.org/map/precipitation_new/{z}/{x}/{y}.png?appid=${apiKey}`,
            {
                attribution: '© OpenWeatherMap',
                opacity: 0.7,
                maxZoom: 19
            }
        );

        // Clouds layer
        const cloudsLayer = L.tileLayer(
            `https://tile.openweathermap.org/map/clouds_new/{z}/{x}/{y}.png?appid=${apiKey}`,
            {
                attribution: '© OpenWeatherMap',
                opacity: 0.6,
                maxZoom: 19
            }
        );

        // Temperature layer
        const temperatureLayer = L.tileLayer(
            `https://tile.openweathermap.org/map/temp_new/{z}/{x}/{y}.png?appid=${apiKey}`,
            {
                attribution: '© OpenWeatherMap',
                opacity: 0.6,
                maxZoom: 19
            }
        );

        // Wind layer
        const windLayer = L.tileLayer(
            `https://tile.openweathermap.org/map/wind_new/{z}/{x}/{y}.png?appid=${apiKey}`,
            {
                attribution: '© OpenWeatherMap',
                opacity: 0.6,
                maxZoom: 19
            }
        );

        // Store layers
        this.radarLayers.set('precipitation', precipitationLayer);
        this.radarLayers.set('clouds', cloudsLayer);
        this.radarLayers.set('temperature', temperatureLayer);
        this.radarLayers.set('wind', windLayer);

        // Add default layer (precipitation)
        precipitationLayer.addTo(this.map);
    }

    /**
     * Add custom map controls
     */
    addMapControls() {
        // Layer control
        const layerControl = L.control.layers(null, {
            'Precipitation': this.radarLayers.get('precipitation'),
            'Clouds': this.radarLayers.get('clouds'),
            'Temperature': this.radarLayers.get('temperature'),
            'Wind': this.radarLayers.get('wind')
        }, {
            position: 'topright',
            collapsed: false
        });
        
        layerControl.addTo(this.map);

        // Custom animation control
        this.addAnimationControl();

        // Legend control
        this.addLegendControl();
    }

    /**
     * Add animation control for radar playback
     */
    addAnimationControl() {
        const AnimationControl = L.Control.extend({
            onAdd: (map) => {
                const container = L.DomUtil.create('div', 'leaflet-bar leaflet-control leaflet-control-custom');
                
                container.innerHTML = `
                    <div class="radar-animation-controls">
                        <button id="radar-play-pause" class="control-btn" title="Play/Pause Animation">
                            <i class="fas fa-play"></i>
                        </button>
                        <button id="radar-refresh" class="control-btn" title="Refresh Data">
                            <i class="fas fa-sync-alt"></i>
                        </button>
                    </div>
                `;

                // Prevent map interaction when clicking controls
                L.DomEvent.disableClickPropagation(container);
                L.DomEvent.disableScrollPropagation(container);

                return container;
            },

            onRemove: (map) => {
                // Cleanup if needed
            }
        });

        const animationControl = new AnimationControl({ position: 'topleft' });
        animationControl.addTo(this.map);

        // Add event listeners for animation controls
        setTimeout(() => {
            $('#radar-play-pause').on('click', () => this.toggleAnimation());
            $('#radar-refresh').on('click', () => this.refreshRadarData());
        }, 100);
    }

    /**
     * Add legend control for radar data interpretation
     */
    addLegendControl() {
        const LegendControl = L.Control.extend({
            onAdd: (map) => {
                const container = L.DomUtil.create('div', 'leaflet-control leaflet-bar radar-legend');
                
                container.innerHTML = `
                    <div class="legend-content">
                        <h4>Precipitation</h4>
                        <div class="legend-scale">
                            <div class="legend-item">
                                <span class="legend-color" style="background: rgba(0,0,255,0.3)"></span>
                                <span>Light</span>
                            </div>
                            <div class="legend-item">
                                <span class="legend-color" style="background: rgba(0,255,0,0.5)"></span>
                                <span>Moderate</span>
                            </div>
                            <div class="legend-item">
                                <span class="legend-color" style="background: rgba(255,255,0,0.7)"></span>
                                <span>Heavy</span>
                            </div>
                            <div class="legend-item">
                                <span class="legend-color" style="background: rgba(255,0,0,0.8)"></span>
                                <span>Intense</span>
                            </div>
                        </div>
                        <div class="legend-timestamp" id="radar-timestamp">
                            Last updated: <span id="radar-time">--</span>
                        </div>
                    </div>
                `;

                L.DomEvent.disableClickPropagation(container);
                return container;
            }
        });

        const legendControl = new LegendControl({ position: 'bottomright' });
        legendControl.addTo(this.map);
    }

    /**
     * Set up map event listeners
     */
    setupEventListeners() {
        // Map click handler
        this.map.on('click', (e) => {
            if (this.clickCallback && typeof this.clickCallback === 'function') {
                this.clickCallback(e.latlng.lat, e.latlng.lng);
            }
        });

        // Map move handler
        this.map.on('moveend', () => {
            // Update radar data for new view if needed
            this.updateRadarForCurrentView();
        });

        // Layer change handler
        this.map.on('overlayadd overlayremove', (e) => {
            this.updateLegendForLayer(e.layer);
        });
    }

    /**
     * Update radar layer with latest data
     * @param {string} timestamp - Optional timestamp for historical data
     */
    updateRadarLayer(timestamp = null) {
        if (!this.isInitialized) return;

        const now = Date.now();
        
        // Avoid too frequent updates
        if (now - this.lastUpdate < CONFIG.CACHE.RADAR_TIMEOUT) {
            return;
        }

        try {
            // Update all radar layers with fresh tiles
            this.radarLayers.forEach((layer, type) => {
                if (this.map.hasLayer(layer)) {
                    // Force refresh by adding cache-busting parameter
                    const url = layer._url;
                    const separator = url.includes('?') ? '&' : '?';
                    const newUrl = `${url}${separator}t=${now}`;
                    
                    // Update layer URL
                    layer.setUrl(newUrl);
                }
            });

            this.lastUpdate = now;
            this.updateTimestamp();

        } catch (error) {
            console.error('Error updating radar layer:', error);
        }
    }

    /**
     * Add weather overlay to the map
     * @param {string} type - Overlay type ('precipitation', 'clouds', etc.)
     * @param {Object} data - Overlay data
     */
    addWeatherOverlay(type, data) {
        if (!this.isInitialized) return;

        const layer = this.radarLayers.get(type);
        if (layer && !this.map.hasLayer(layer)) {
            layer.addTo(this.map);
        }
    }

    /**
     * Remove weather overlay from the map
     * @param {string} type - Overlay type to remove
     */
    removeWeatherOverlay(type) {
        if (!this.isInitialized) return;

        const layer = this.radarLayers.get(type);
        if (layer && this.map.hasLayer(layer)) {
            this.map.removeLayer(layer);
        }
    }

    /**
     * Set map center coordinates
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     */
    setCenter(lat, lon) {
        if (!this.isInitialized || !Utils.validateCoordinates(lat, lon)) return;

        this.map.setView([lat, lon], this.map.getZoom());
    }

    /**
     * Set map zoom level
     * @param {number} level - Zoom level
     */
    setZoom(level) {
        if (!this.isInitialized) return;

        const clampedZoom = Math.max(this.defaultOptions.minZoom, 
                           Math.min(this.defaultOptions.maxZoom, level));
        this.map.setZoom(clampedZoom);
    }

    /**
     * Set click callback function
     * @param {Function} callback - Callback function for map clicks
     */
    onMapClick(callback) {
        this.clickCallback = callback;
    }

    /**
     * Toggle radar animation
     */
    toggleAnimation() {
        if (this.isAnimating) {
            this.stopAnimation();
        } else {
            this.startAnimation();
        }
    }

    /**
     * Start radar animation
     */
    startAnimation() {
        if (this.isAnimating) return;

        this.isAnimating = true;
        $('#radar-play-pause i').removeClass('fa-play').addClass('fa-pause');

        // Simple animation by refreshing layers periodically
        this.animationInterval = setInterval(() => {
            this.updateRadarLayer();
        }, 2000); // Update every 2 seconds

        Utils.showToast('Radar animation started', 'info');
    }

    /**
     * Stop radar animation
     */
    stopAnimation() {
        if (!this.isAnimating) return;

        this.isAnimating = false;
        $('#radar-play-pause i').removeClass('fa-pause').addClass('fa-play');

        if (this.animationInterval) {
            clearInterval(this.animationInterval);
            this.animationInterval = null;
        }

        Utils.showToast('Radar animation stopped', 'info');
    }

    /**
     * Refresh radar data
     */
    refreshRadarData() {
        this.lastUpdate = 0; // Force update
        this.updateRadarLayer();
        Utils.showToast('Radar data refreshed', 'success');
    }

    /**
     * Update radar data for current map view
     */
    updateRadarForCurrentView() {
        // This could be enhanced to load higher resolution data for current view
        // For now, we just ensure layers are up to date
        this.updateRadarLayer();
    }

    /**
     * Update legend for current layer
     * @param {L.Layer} layer - Current active layer
     */
    updateLegendForLayer(layer) {
        // Update legend content based on active layer type
        // This is a simplified version - could be enhanced with layer-specific legends
    }

    /**
     * Update timestamp display
     */
    updateTimestamp() {
        const timeElement = $('#radar-time');
        if (timeElement.length) {
            timeElement.text(moment().format('HH:mm:ss'));
        }
    }

    /**
     * Show error message in map container
     * @param {string} message - Error message
     */
    showError(message) {
        const container = document.getElementById(this.containerId);
        if (container) {
            container.innerHTML = `
                <div class="map-error">
                    <i class="fas fa-exclamation-triangle"></i>
                    <p>${message}</p>
                    <button onclick="location.reload()" class="retry-btn">Retry</button>
                </div>
            `;
        }
    }

    /**
     * Show loading state
     */
    showLoading() {
        const container = document.getElementById(this.containerId);
        if (container) {
            container.innerHTML = `
                <div class="map-loading">
                    <i class="fas fa-spinner fa-spin"></i>
                    <p>Loading radar map...</p>
                </div>
            `;
        }
    }

    /**
     * Get current map bounds
     * @returns {Object} - Map bounds object
     */
    getBounds() {
        if (!this.isInitialized) return null;
        
        const bounds = this.map.getBounds();
        return {
            north: bounds.getNorth(),
            south: bounds.getSouth(),
            east: bounds.getEast(),
            west: bounds.getWest()
        };
    }

    /**
     * Get current map center
     * @returns {Object} - Center coordinates
     */
    getCenter() {
        if (!this.isInitialized) return null;
        
        const center = this.map.getCenter();
        return {
            lat: center.lat,
            lon: center.lng
        };
    }

    /**
     * Add marker to the map
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     * @param {Object} options - Marker options
     * @returns {L.Marker} - Created marker
     */
    addMarker(lat, lon, options = {}) {
        if (!this.isInitialized || !Utils.validateCoordinates(lat, lon)) return null;

        const marker = L.marker([lat, lon], options).addTo(this.map);
        return marker;
    }

    /**
     * Remove all markers from the map
     */
    clearMarkers() {
        if (!this.isInitialized) return;

        this.map.eachLayer((layer) => {
            if (layer instanceof L.Marker) {
                this.map.removeLayer(layer);
            }
        });
    }

    /**
     * Fit map to show all markers
     */
    fitToMarkers() {
        if (!this.isInitialized) return;

        const group = new L.featureGroup();
        this.map.eachLayer((layer) => {
            if (layer instanceof L.Marker) {
                group.addLayer(layer);
            }
        });

        if (group.getLayers().length > 0) {
            this.map.fitBounds(group.getBounds().pad(0.1));
        }
    }

    /**
     * Destroy the map and clean up resources
     */
    destroy() {
        if (this.animationInterval) {
            clearInterval(this.animationInterval);
        }

        if (this.map) {
            this.map.remove();
            this.map = null;
        }

        this.radarLayers.clear();
        this.isInitialized = false;
    }

    /**
     * Resize map to fit container
     */
    resize() {
        if (this.isInitialized && this.map) {
            setTimeout(() => {
                this.map.invalidateSize();
            }, 100);
        }
    }
}