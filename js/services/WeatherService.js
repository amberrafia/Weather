/**
 * Weather Service
 * Central service for fetching and managing weather data from external APIs
 */
class WeatherService {
    constructor() {
        this.apiKey = CONFIG.API.OPENWEATHER.KEY;
        this.baseUrl = CONFIG.API.OPENWEATHER.BASE_URL;
        this.requestCount = 0;
        this.lastRequestTime = 0;
        this.rateLimitReset = 0;
    }

    /**
     * Get current weather conditions
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     * @returns {Promise<CurrentWeather>} - Promise resolving to CurrentWeather object
     */
    async getCurrentWeather(lat, lon) {
        if (!Utils.validateCoordinates(lat, lon)) {
            throw new Error('Invalid coordinates provided');
        }

        // Check cache first
        const cacheKey = `current_${lat}_${lon}`;
        const cached = this.getFromCache(cacheKey);
        if (cached && Date.now() - cached.timestamp < CONFIG.CACHE.WEATHER_TIMEOUT) {
            return new CurrentWeather(cached.data);
        }

        await this.checkRateLimit();

        const url = `${this.baseUrl}/weather?lat=${lat}&lon=${lon}&appid=${this.apiKey}&units=metric`;
        
        try {
            const response = await this.makeRequest(url);
            const data = await response.json();

            const currentWeather = new CurrentWeather({
                temperature: data.main.temp,
                feelsLike: data.main.feels_like,
                humidity: data.main.humidity,
                windSpeed: data.wind?.speed || 0,
                windDirection: data.wind?.deg || 0,
                pressure: data.main.pressure,
                visibility: data.visibility || 0,
                uvIndex: 0, // Not available in current weather API
                condition: data.weather[0].main,
                description: data.weather[0].description,
                icon: data.weather[0].icon,
                timestamp: Date.now()
            });

            if (!currentWeather.isValid()) {
                throw new Error(CONFIG.ERRORS.INVALID_DATA);
            }

            // Cache the result
            this.setCache(cacheKey, currentWeather, CONFIG.CACHE.WEATHER_TIMEOUT);
            
            return currentWeather;

        } catch (error) {
            throw this.handleApiError(error);
        }
    }

    /**
     * Get hourly forecast data
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     * @param {number} hours - Number of hours to fetch (default 24)
     * @returns {Promise<HourlyData[]>} - Promise resolving to array of HourlyData objects
     */
    async getHourlyForecast(lat, lon, hours = 24) {
        if (!Utils.validateCoordinates(lat, lon)) {
            throw new Error('Invalid coordinates provided');
        }

        // Check cache first
        const cacheKey = `hourly_${lat}_${lon}`;
        const cached = this.getFromCache(cacheKey);
        if (cached && Date.now() - cached.timestamp < CONFIG.CACHE.WEATHER_TIMEOUT) {
            return cached.data.slice(0, hours);
        }

        await this.checkRateLimit();

        const url = `${this.baseUrl}/forecast?lat=${lat}&lon=${lon}&appid=${this.apiKey}&units=metric`;
        
        try {
            const response = await this.makeRequest(url);
            const data = await response.json();

            const hourlyData = data.list.map(item => new HourlyData({
                timestamp: item.dt * 1000,
                temperature: item.main.temp,
                feelsLike: item.main.feels_like,
                humidity: item.main.humidity,
                precipitationChance: (item.pop || 0) * 100, // Convert to percentage
                precipitationAmount: item.rain?.['3h'] || item.snow?.['3h'] || 0,
                windSpeed: item.wind?.speed || 0,
                windDirection: item.wind?.deg || 0,
                condition: item.weather[0].main,
                description: item.weather[0].description,
                icon: item.weather[0].icon,
                uvIndex: 0 // Not available in 5-day forecast API
            })).filter(hour => hour.isValid());

            // Cache the result
            this.setCache(cacheKey, hourlyData, CONFIG.CACHE.WEATHER_TIMEOUT);
            
            return hourlyData.slice(0, hours);

        } catch (error) {
            throw this.handleApiError(error);
        }
    }

    /**
     * Get weather alerts for location
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     * @returns {Promise<WeatherAlert[]>} - Promise resolving to array of WeatherAlert objects
     */
    async getWeatherAlerts(lat, lon) {
        if (!Utils.validateCoordinates(lat, lon)) {
            throw new Error('Invalid coordinates provided');
        }

        // Check cache first
        const cacheKey = `alerts_${lat}_${lon}`;
        const cached = this.getFromCache(cacheKey);
        if (cached && Date.now() - cached.timestamp < CONFIG.INTERVALS.ALERT_CHECK) {
            return cached.data;
        }

        try {
            // For OpenWeatherMap free tier, we need to use One Call API for alerts
            // Since we don't have access to One Call API in free tier, we'll generate
            // alerts based on current conditions and forecast
            const [current, hourly] = await Promise.all([
                this.getCurrentWeather(lat, lon),
                this.getHourlyForecast(lat, lon, 6)
            ]);

            const alerts = this.generateAlertsFromData(current, hourly);

            // Cache the result
            this.setCache(cacheKey, alerts, CONFIG.INTERVALS.ALERT_CHECK);
            
            return alerts;

        } catch (error) {
            console.warn('Could not fetch weather alerts:', error);
            return [];
        }
    }

    /**
     * Get daily forecast data
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     * @param {number} days - Number of days to fetch (default 7)
     * @returns {Promise<DailyData[]>} - Promise resolving to array of DailyData objects
     */
    async getDailyForecast(lat, lon, days = 7) {
        if (!Utils.validateCoordinates(lat, lon)) {
            throw new Error('Invalid coordinates provided');
        }

        // Check cache first
        const cacheKey = `daily_${lat}_${lon}`;
        const cached = this.getFromCache(cacheKey);
        if (cached && Date.now() - cached.timestamp < CONFIG.CACHE.WEATHER_TIMEOUT) {
            return cached.data.slice(0, days);
        }

        await this.checkRateLimit();

        const url = `${this.baseUrl}/forecast?lat=${lat}&lon=${lon}&appid=${this.apiKey}&units=metric`;
        
        try {
            const response = await this.makeRequest(url);
            const data = await response.json();

            // Group hourly data by day and calculate daily aggregates
            const dailyMap = new Map();
            
            data.list.forEach(item => {
                const date = moment(item.dt * 1000).startOf('day').valueOf();
                
                if (!dailyMap.has(date)) {
                    dailyMap.set(date, {
                        date: date,
                        temperatures: [],
                        conditions: [],
                        icons: [],
                        precipitationChances: [],
                        precipitationAmounts: [],
                        windSpeeds: [],
                        windDirections: [],
                        humidities: [],
                        uvIndices: []
                    });
                }
                
                const dayData = dailyMap.get(date);
                dayData.temperatures.push(item.main.temp);
                dayData.conditions.push(item.weather[0].description);
                dayData.icons.push(item.weather[0].icon);
                dayData.precipitationChances.push((item.pop || 0) * 100);
                dayData.precipitationAmounts.push(item.rain?.['3h'] || item.snow?.['3h'] || 0);
                dayData.windSpeeds.push(item.wind?.speed || 0);
                dayData.windDirections.push(item.wind?.deg || 0);
                dayData.humidities.push(item.main.humidity);
                dayData.uvIndices.push(0); // Not available in 5-day forecast
            });

            // Convert to DailyData objects
            const dailyData = Array.from(dailyMap.values()).map(dayInfo => {
                // Calculate aggregates
                const temps = dayInfo.temperatures;
                const temperatureHigh = Math.max(...temps);
                const temperatureLow = Math.min(...temps);
                
                // Get most common condition and icon
                const conditionCounts = {};
                const iconCounts = {};
                
                dayInfo.conditions.forEach(condition => {
                    conditionCounts[condition] = (conditionCounts[condition] || 0) + 1;
                });
                
                dayInfo.icons.forEach(icon => {
                    iconCounts[icon] = (iconCounts[icon] || 0) + 1;
                });
                
                const mostCommonCondition = Object.keys(conditionCounts).reduce((a, b) => 
                    conditionCounts[a] > conditionCounts[b] ? a : b
                );
                
                const mostCommonIcon = Object.keys(iconCounts).reduce((a, b) => 
                    iconCounts[a] > iconCounts[b] ? a : b
                );
                
                // Calculate averages
                const avgPrecipChance = dayInfo.precipitationChances.reduce((a, b) => a + b, 0) / dayInfo.precipitationChances.length;
                const totalPrecipAmount = dayInfo.precipitationAmounts.reduce((a, b) => a + b, 0);
                const avgWindSpeed = dayInfo.windSpeeds.reduce((a, b) => a + b, 0) / dayInfo.windSpeeds.length;
                const avgWindDirection = dayInfo.windDirections.reduce((a, b) => a + b, 0) / dayInfo.windDirections.length;
                const avgHumidity = dayInfo.humidities.reduce((a, b) => a + b, 0) / dayInfo.humidities.length;
                
                return new DailyData({
                    date: dayInfo.date,
                    temperatureHigh: temperatureHigh,
                    temperatureLow: temperatureLow,
                    humidity: avgHumidity,
                    precipitationChance: avgPrecipChance,
                    precipitationAmount: totalPrecipAmount,
                    windSpeed: avgWindSpeed,
                    windDirection: avgWindDirection,
                    condition: mostCommonCondition.split(' ').map(word => 
                        word.charAt(0).toUpperCase() + word.slice(1)
                    ).join(' '),
                    description: mostCommonCondition,
                    icon: mostCommonIcon,
                    uvIndex: 0 // Not available in free tier
                });
            }).filter(day => day.isValid());

            // Cache the result
            this.setCache(cacheKey, dailyData, CONFIG.CACHE.WEATHER_TIMEOUT);
            
            return dailyData.slice(0, days);

        } catch (error) {
            throw this.handleApiError(error);
        }
    }

    /**
     * Get radar data for interactive map
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     * @param {number} zoom - Map zoom level
     * @returns {Promise<Object>} - Promise resolving to radar data object
     */
    async getRadarData(lat, lon, zoom = 10) {
        if (!Utils.validateCoordinates(lat, lon)) {
            throw new Error('Invalid coordinates provided');
        }

        // Check cache first
        const cacheKey = `radar_${lat}_${lon}_${zoom}`;
        const cached = this.getFromCache(cacheKey);
        if (cached && Date.now() - cached.timestamp < CONFIG.CACHE.RADAR_TIMEOUT) {
            return cached.data;
        }

        try {
            // For OpenWeatherMap, radar data is available through map tiles
            // We'll return the tile URL pattern for the radar overlay
            const radarData = {
                tileUrl: `https://tile.openweathermap.org/map/precipitation_new/{z}/{x}/{y}.png?appid=${this.apiKey}`,
                center: { lat, lon },
                zoom: zoom,
                timestamp: Date.now(),
                layers: {
                    precipitation: `https://tile.openweathermap.org/map/precipitation_new/{z}/{x}/{y}.png?appid=${this.apiKey}`,
                    clouds: `https://tile.openweathermap.org/map/clouds_new/{z}/{x}/{y}.png?appid=${this.apiKey}`,
                    temperature: `https://tile.openweathermap.org/map/temp_new/{z}/{x}/{y}.png?appid=${this.apiKey}`
                }
            };

            // Cache the result
            this.setCache(cacheKey, radarData, CONFIG.CACHE.RADAR_TIMEOUT);
            
            return radarData;

        } catch (error) {
            throw this.handleApiError(error);
        }
    }

    /**
     * Generate alerts based on current weather and forecast data
     * @param {CurrentWeather} current - Current weather data
     * @param {HourlyData[]} hourly - Hourly forecast data
     * @returns {WeatherAlert[]} - Array of generated alerts
     */
    generateAlertsFromData(current, hourly) {
        const alerts = [];
        const now = Date.now();

        // Heat wave alert
        if (current.temperature > CONFIG.ALERTS.HEATWAVE.TEMPERATURE_THRESHOLD) {
            const severity = current.temperature > CONFIG.ALERTS.HEATWAVE.EXTREME_THRESHOLD ? 'extreme' : 'severe';
            alerts.push(new WeatherAlert({
                type: current.temperature > CONFIG.ALERTS.HEATWAVE.EXTREME_THRESHOLD ? 'extreme_heat' : 'heatwave',
                severity: severity,
                title: `${severity === 'extreme' ? 'Extreme Heat' : 'Heat Wave'} Warning`,
                description: `Current temperature is ${Utils.formatTemperature(current.temperature)}. Take precautions to stay cool and hydrated.`,
                startTime: now,
                endTime: now + (4 * 60 * 60 * 1000), // 4 hours
                instructions: [
                    'Stay indoors during peak hours',
                    'Drink plenty of water',
                    'Avoid strenuous outdoor activities',
                    'Check on elderly neighbors and relatives'
                ]
            }));
        }

        // Storm alert
        if (current.windSpeed > CONFIG.ALERTS.STORM.WIND_SPEED_THRESHOLD / 3.6) { // Convert km/h to m/s
            alerts.push(new WeatherAlert({
                type: 'storm',
                severity: 'moderate',
                title: 'High Wind Warning',
                description: `Strong winds detected: ${Utils.formatWindSpeed(current.windSpeed)}. Secure loose objects.`,
                startTime: now,
                endTime: now + (2 * 60 * 60 * 1000), // 2 hours
                instructions: [
                    'Secure outdoor furniture and objects',
                    'Avoid driving high-profile vehicles',
                    'Stay away from trees and power lines'
                ]
            }));
        }

        // Rain alerts for next 2 hours
        const nextTwoHours = hourly.slice(0, 2);
        for (let i = 0; i < nextTwoHours.length; i++) {
            const hour = nextTwoHours[i];
            if (hour.precipitationChance > CONFIG.ALERTS.RAIN.PROBABILITY_THRESHOLD) {
                const hourTime = new Date(hour.timestamp);
                alerts.push(new WeatherAlert({
                    type: 'rain',
                    severity: hour.precipitationChance > 70 ? 'moderate' : 'minor',
                    title: 'Rain Expected',
                    description: `${Math.round(hour.precipitationChance)}% chance of rain at ${Utils.formatDateTime(hourTime, 'HH:mm')}`,
                    startTime: hour.timestamp,
                    endTime: hour.timestamp + (60 * 60 * 1000), // 1 hour
                    instructions: [
                        'Carry an umbrella',
                        'Plan indoor activities',
                        'Drive carefully if traveling'
                    ]
                }));
            }

            // Thunderstorm alert
            if (hour.condition.toLowerCase().includes('thunderstorm') || 
                hour.condition.toLowerCase().includes('storm')) {
                alerts.push(new WeatherAlert({
                    type: 'thunderstorm',
                    severity: 'severe',
                    title: 'Thunderstorm Warning',
                    description: `Thunderstorm expected at ${Utils.formatDateTime(hour.timestamp, 'HH:mm')}`,
                    startTime: hour.timestamp,
                    endTime: hour.timestamp + (2 * 60 * 60 * 1000), // 2 hours
                    instructions: [
                        'Stay indoors',
                        'Avoid using electrical appliances',
                        'Stay away from windows',
                        'Do not use phones during lightning'
                    ]
                }));
            }
        }

        // Remove duplicates and sort by priority
        const uniqueAlerts = alerts.filter((alert, index, self) => 
            index === self.findIndex(a => a.type === alert.type && a.startTime === alert.startTime)
        );

        return uniqueAlerts.sort((a, b) => b.getPriority() - a.getPriority());
    }

    /**
     * Make HTTP request with error handling
     * @param {string} url - Request URL
     * @returns {Promise<Response>} - Promise resolving to Response object
     */
    async makeRequest(url) {
        const response = await fetch(url);
        
        if (!response.ok) {
            if (response.status === 429) {
                throw new Error('API_RATE_LIMIT');
            } else if (response.status === 404) {
                throw new Error('NOT_FOUND');
            } else if (response.status >= 500) {
                throw new Error('SERVER_ERROR');
            } else {
                throw new Error('REQUEST_FAILED');
            }
        }

        this.requestCount++;
        this.lastRequestTime = Date.now();
        
        return response;
    }

    /**
     * Check API rate limits
     * @returns {Promise<void>} - Promise that resolves when rate limit check is complete
     */
    async checkRateLimit() {
        const now = Date.now();
        const timeSinceLastRequest = now - this.lastRequestTime;
        
        // Enforce minimum time between requests (1 second)
        if (timeSinceLastRequest < 1000) {
            await new Promise(resolve => setTimeout(resolve, 1000 - timeSinceLastRequest));
        }

        // Check daily limit
        if (this.requestCount >= CONFIG.API.RATE_LIMIT.MAX_REQUESTS_PER_DAY) {
            throw new Error(CONFIG.ERRORS.API_LIMIT);
        }
    }

    /**
     * Handle API errors with user-friendly messages
     * @param {Error} error - Error object
     * @returns {Error} - Processed error with user-friendly message
     */
    handleApiError(error) {
        console.error('API Error Details:', error);
        
        if (error.message === 'API_RATE_LIMIT') {
            return new Error(CONFIG.ERRORS.API_LIMIT);
        } else if (error.message === 'NOT_FOUND') {
            return new Error(CONFIG.ERRORS.CITY_NOT_FOUND);
        } else if (error.message === 'SERVER_ERROR') {
            return new Error('Weather service is temporarily unavailable. Please try again later.');
        } else if (error.message === 'REQUEST_FAILED') {
            return new Error('Weather API request failed. Please check your API key.');
        } else if (error.name === 'TypeError' || error.message.includes('fetch')) {
            return new Error(CONFIG.ERRORS.NETWORK);
        } else if (error.message.includes('CORS')) {
            return new Error('API access blocked. Please check CORS settings.');
        } else {
            return new Error(`Weather service error: ${error.message}`);
        }
    }

    /**
     * Get data from cache
     * @param {string} key - Cache key
     * @returns {Object|null} - Cached data or null
     */
    getFromCache(key) {
        try {
            const cached = localStorage.getItem(`weather_cache_${key}`);
            if (cached) {
                return JSON.parse(cached);
            }
        } catch (error) {
            console.error('Error reading from cache:', error);
        }
        return null;
    }

    /**
     * Set data in cache
     * @param {string} key - Cache key
     * @param {*} data - Data to cache
     * @param {number} timeout - Cache timeout in milliseconds
     */
    setCache(key, data, timeout) {
        try {
            const cacheData = {
                data: data,
                timestamp: Date.now(),
                expires: Date.now() + timeout
            };
            localStorage.setItem(`weather_cache_${key}`, JSON.stringify(cacheData));
            
            // Clean up expired cache entries
            this.cleanupCache();
        } catch (error) {
            console.error('Error setting cache:', error);
        }
    }

    /**
     * Clean up expired cache entries
     */
    cleanupCache() {
        try {
            const now = Date.now();
            const keysToRemove = [];
            
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && key.startsWith('weather_cache_')) {
                    const cached = JSON.parse(localStorage.getItem(key));
                    if (cached.expires && now > cached.expires) {
                        keysToRemove.push(key);
                    }
                }
            }
            
            keysToRemove.forEach(key => localStorage.removeItem(key));
        } catch (error) {
            console.error('Error cleaning up cache:', error);
        }
    }

    /**
     * Clear all cached data
     */
    clearCache() {
        try {
            const keysToRemove = [];
            for (let i = 0; i < localStorage.length; i++) {
                const key = localStorage.key(i);
                if (key && key.startsWith('weather_cache_')) {
                    keysToRemove.push(key);
                }
            }
            keysToRemove.forEach(key => localStorage.removeItem(key));
        } catch (error) {
            console.error('Error clearing cache:', error);
        }
    }

    /**
     * Set API key
     * @param {string} key - API key
     */
    setApiKey(key) {
        this.apiKey = key;
    }

    /**
     * Set cache timeout
     * @param {number} minutes - Timeout in minutes
     */
    setCacheTimeout(minutes) {
        CONFIG.CACHE.WEATHER_TIMEOUT = minutes * 60 * 1000;
    }
}