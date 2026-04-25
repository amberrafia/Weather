/**
 * Location Service
 * Handles geolocation detection and coordinate management
 */
class LocationService {
    constructor() {
        this.currentLocation = null;
        this.watchId = null;
        this.isWatching = false;
    }

    /**
     * Get current location using browser geolocation API
     * @returns {Promise<Location>} - Promise resolving to Location object
     */
    async getCurrentLocation() {
        return new Promise((resolve, reject) => {
            if (!this.isLocationSupported()) {
                reject(new Error(CONFIG.ERRORS.LOCATION_UNAVAILABLE));
                return;
            }

            const options = {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 5 * 60 * 1000 // 5 minutes
            };

            navigator.geolocation.getCurrentPosition(
                async (position) => {
                    try {
                        const location = new Location({
                            lat: position.coords.latitude,
                            lon: position.coords.longitude
                        });

                        // Try to get city name from coordinates
                        await this.enrichLocationData(location);
                        
                        this.currentLocation = location;
                        this.cacheLocation(location);
                        resolve(location);
                    } catch (error) {
                        reject(error);
                    }
                },
                (error) => {
                    let errorMessage = CONFIG.ERRORS.LOCATION_DENIED;
                    
                    switch (error.code) {
                        case error.PERMISSION_DENIED:
                            errorMessage = CONFIG.ERRORS.LOCATION_DENIED;
                            break;
                        case error.POSITION_UNAVAILABLE:
                            errorMessage = CONFIG.ERRORS.LOCATION_UNAVAILABLE;
                            break;
                        case error.TIMEOUT:
                            errorMessage = 'Location request timed out. Please try again.';
                            break;
                    }
                    
                    reject(new Error(errorMessage));
                },
                options
            );
        });
    }

    /**
     * Get location by city name using geocoding
     * @param {string} cityName - Name of the city
     * @returns {Promise<Location>} - Promise resolving to Location object
     */
    async getLocationByCity(cityName) {
        if (!cityName || cityName.trim().length === 0) {
            throw new Error('City name is required');
        }

        const url = `${CONFIG.API.OPENWEATHER.BASE_URL}/weather?q=${encodeURIComponent(cityName)}&appid=${CONFIG.API.OPENWEATHER.KEY}`;
        
        try {
            const response = await fetch(url);
            
            if (!response.ok) {
                if (response.status === 404) {
                    throw new Error(CONFIG.ERRORS.CITY_NOT_FOUND);
                } else if (response.status === 429) {
                    throw new Error(CONFIG.ERRORS.API_LIMIT);
                } else {
                    throw new Error(CONFIG.ERRORS.NETWORK);
                }
            }

            const data = await response.json();
            
            const location = new Location({
                lat: data.coord.lat,
                lon: data.coord.lon,
                city: data.name,
                country: data.sys.country,
                timezone: data.timezone
            });

            if (!location.isValid()) {
                throw new Error(CONFIG.ERRORS.INVALID_DATA);
            }

            this.currentLocation = location;
            this.cacheLocation(location);
            return location;
            
        } catch (error) {
            if (error.message.includes('CONFIG.ERRORS')) {
                throw error;
            }
            throw new Error(CONFIG.ERRORS.NETWORK);
        }
    }

    /**
     * Check if geolocation is supported
     * @returns {boolean} - True if geolocation is supported
     */
    isLocationSupported() {
        return 'geolocation' in navigator && CONFIG.FEATURES.GEOLOCATION;
    }

    /**
     * Start watching location changes (for mobile devices)
     * @param {Function} callback - Callback function called when location changes
     * @returns {boolean} - True if watching started successfully
     */
    watchLocation(callback) {
        if (!this.isLocationSupported() || this.isWatching) {
            return false;
        }

        const options = {
            enableHighAccuracy: true,
            timeout: 15000,
            maximumAge: 60000 // 1 minute
        };

        this.watchId = navigator.geolocation.watchPosition(
            async (position) => {
                try {
                    const newLocation = new Location({
                        lat: position.coords.latitude,
                        lon: position.coords.longitude
                    });

                    // Only update if location changed significantly (>100m)
                    if (!this.currentLocation || 
                        this.currentLocation.distanceTo(newLocation) > 0.1) {
                        
                        await this.enrichLocationData(newLocation);
                        this.currentLocation = newLocation;
                        this.cacheLocation(newLocation);
                        
                        if (callback && typeof callback === 'function') {
                            callback(newLocation);
                        }
                    }
                } catch (error) {
                    console.error('Error in location watch:', error);
                }
            },
            (error) => {
                console.error('Location watch error:', error);
                this.stopWatching();
            },
            options
        );

        this.isWatching = true;
        return true;
    }

    /**
     * Stop watching location changes
     */
    stopWatching() {
        if (this.watchId !== null) {
            navigator.geolocation.clearWatch(this.watchId);
            this.watchId = null;
            this.isWatching = false;
        }
    }

    /**
     * Get cached location from localStorage
     * @returns {Location|null} - Cached location or null
     */
    getCachedLocation() {
        try {
            const cached = localStorage.getItem('weather_location');
            if (cached) {
                const data = JSON.parse(cached);
                if (Date.now() - data.timestamp < CONFIG.CACHE.LOCATION_TIMEOUT) {
                    return new Location(data.location);
                }
            }
        } catch (error) {
            console.error('Error reading cached location:', error);
        }
        return null;
    }

    /**
     * Cache location in localStorage
     * @param {Location} location - Location to cache
     */
    cacheLocation(location) {
        try {
            const cacheData = {
                location: {
                    lat: location.lat,
                    lon: location.lon,
                    city: location.city,
                    country: location.country,
                    state: location.state,
                    timezone: location.timezone
                },
                timestamp: Date.now()
            };
            localStorage.setItem('weather_location', JSON.stringify(cacheData));
        } catch (error) {
            console.error('Error caching location:', error);
        }
    }

    /**
     * Enrich location data with city/country information
     * @param {Location} location - Location to enrich
     */
    async enrichLocationData(location) {
        try {
            const url = `${CONFIG.API.OPENWEATHER.BASE_URL}/weather?lat=${location.lat}&lon=${location.lon}&appid=${CONFIG.API.OPENWEATHER.KEY}`;
            const response = await fetch(url);
            
            if (response.ok) {
                const data = await response.json();
                location.city = data.name;
                location.country = data.sys.country;
                location.timezone = data.timezone;
            }
        } catch (error) {
            console.warn('Could not enrich location data:', error);
            // Continue without enrichment
        }
    }

    /**
     * Validate coordinates
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     * @returns {boolean} - True if coordinates are valid
     */
    validateCoordinates(lat, lon) {
        return Utils.validateCoordinates(lat, lon);
    }

    /**
     * Get current location or return cached/default
     * @returns {Promise<Location>} - Promise resolving to Location object
     */
    async getLocationWithFallback() {
        try {
            // Try to get current location
            return await this.getCurrentLocation();
        } catch (error) {
            console.warn('Could not get current location:', error);
            
            // Try cached location
            const cached = this.getCachedLocation();
            if (cached) {
                this.currentLocation = cached;
                return cached;
            }
            
            // Default to a major city (can be configured)
            try {
                return await this.getLocationByCity('London');
            } catch (fallbackError) {
                throw new Error('Unable to determine location. Please enter a city name manually.');
            }
        }
    }

    /**
     * Clear cached location data
     */
    clearCache() {
        try {
            localStorage.removeItem('weather_location');
        } catch (error) {
            console.error('Error clearing location cache:', error);
        }
    }

    /**
     * Get distance between two locations
     * @param {Location} location1 - First location
     * @param {Location} location2 - Second location
     * @returns {number} - Distance in kilometers
     */
    getDistance(location1, location2) {
        return location1.distanceTo(location2);
    }
}