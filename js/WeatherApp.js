/**
 * Main Weather Application Class
 * Orchestrates all weather features and components
 */
class WeatherApp {
    constructor() {
        this.locationService = new LocationService();
        this.weatherService = new WeatherService();
        this.alertManager = new AlertManager();
        this.forecastDisplay = null;
        this.radarMap = null;
        
        this.currentLocation = null;
        this.currentWeatherData = null;
        this.isInitialized = false;
        this.updateIntervals = new Map();
        
        // Bind methods to preserve context
        this.handleLocationChange = this.handleLocationChange.bind(this);
        this.handleWeatherAlert = this.handleWeatherAlert.bind(this);
        this.handleAlertDismissed = this.handleAlertDismissed.bind(this);
    }

    /**
     * Initialize the weather application
     * @param {string} containerId - Main container element ID (optional)
     * @param {Object} options - Configuration options
     * @returns {Promise<boolean>} - Success status
     */
    async initialize(containerId = null, options = {}) {
        try {
            console.log('Initializing Weather Features Application...');

            // Check browser support
            const support = Utils.checkBrowserSupport();
            if (!support.localStorage || !support.fetch) {
                throw new Error('Browser does not support required features');
            }

            // Set up configuration
            this.applyOptions(options);

            // Initialize UI components
            this.initializeUI();

            // Set up event listeners
            this.setupEventListeners();

            // Initialize location services
            await this.initializeLocation();

            // Initialize weather data
            await this.loadInitialWeatherData();

            // Start monitoring services
            this.startMonitoringServices();

            this.isInitialized = true;
            console.log('Weather application initialized successfully');

            // Show success message
            Utils.showToast('Weather application loaded successfully', 'success');

            return true;

        } catch (error) {
            console.error('Failed to initialize weather application:', error);
            Utils.handleError(error, 'Application Initialization');
            this.showInitializationError(error.message);
            return false;
        }
    }

    /**
     * Apply configuration options
     * @param {Object} options - Configuration options
     */
    applyOptions(options) {
        if (options.apiKey) {
            this.weatherService.setApiKey(options.apiKey);
        }

        if (options.units) {
            // Store preferred units (could be used for temperature conversion)
            this.preferredUnits = options.units;
        }

        if (options.language) {
            // Store preferred language (could be used for weather descriptions)
            this.preferredLanguage = options.language;
        }

        if (options.alertTypes && Array.isArray(options.alertTypes)) {
            this.enabledAlertTypes = options.alertTypes;
        }

        if (options.cacheTimeout) {
            this.weatherService.setCacheTimeout(options.cacheTimeout);
        }
    }

    /**
     * Initialize UI components
     */
    initializeUI() {
        // Initialize forecast display
        this.forecastDisplay = new ForecastDisplay('hourly-forecast-container');

        // Initialize daily forecast display
        this.dailyForecastDisplay = new DailyForecastDisplay('daily-forecast-container');

        // Initialize radar map
        this.radarMap = new RadarMap();

        // Hide loading overlay initially
        this.hideLoadingOverlay();

        // Initialize other UI elements
        this.initializeAlertUI();
        this.initializeRainPredictionUI();
    }

    /**
     * Set up event listeners
     */
    setupEventListeners() {
        // Search functionality
        $('#city-input-btn').on('click', () => this.handleCitySearch());
        $('#city-input').on('keypress', (e) => {
            if (e.which === 13) {
                this.handleCitySearch();
            }
        });

        // Location button
        $('#location-btn').on('click', () => this.handleLocationRequest());

        // Weather alert events
        $(document).on('weatherAlert', this.handleWeatherAlert);
        $(document).on('alertDismissed', this.handleAlertDismissed);

        // Window events
        $(window).on('resize', Utils.throttle(() => {
            if (this.radarMap) {
                this.radarMap.resize();
            }
        }, 250));

        // Visibility change (pause updates when tab is hidden)
        document.addEventListener('visibilitychange', () => {
            if (document.hidden) {
                this.pauseUpdates();
            } else {
                this.resumeUpdates();
            }
        });
    }

    /**
     * Initialize location services
     */
    async initializeLocation() {
        try {
            // Try to get location with fallback
            this.currentLocation = await this.locationService.getLocationWithFallback();
            
            // Start location watching for mobile devices
            if (this.locationService.isLocationSupported()) {
                this.locationService.watchLocation(this.handleLocationChange);
            }

        } catch (error) {
            console.warn('Location initialization failed:', error);
            // Continue without location - user can search manually
        }
    }

    /**
     * Load initial weather data
     */
    async loadInitialWeatherData() {
        if (!this.currentLocation) {
            this.showLocationPrompt();
            return;
        }

        this.showLoadingOverlay('Loading weather data...');

        try {
            await this.loadWeatherData(this.currentLocation);
        } catch (error) {
            console.error('Failed to load initial weather data:', error);
            Utils.handleError(error, 'Initial Data Load');
        } finally {
            this.hideLoadingOverlay();
        }
    }

    /**
     * Load weather data for location
     * @param {Location} location - Location to load data for
     */
    async loadWeatherData(location) {
        try {
            // Load all weather data in parallel
            const [currentWeather, hourlyForecast, dailyForecast, alerts] = await Promise.all([
                this.weatherService.getCurrentWeather(location.lat, location.lon),
                this.weatherService.getHourlyForecast(location.lat, location.lon, 24),
                this.weatherService.getDailyForecast(location.lat, location.lon, 7),
                this.weatherService.getWeatherAlerts(location.lat, location.lon)
            ]);

            // Create weather data object
            this.currentWeatherData = new WeatherData({
                location: location,
                current: currentWeather,
                hourlyForecast: hourlyForecast,
                dailyForecast: dailyForecast,
                alerts: alerts
            });

            // Update UI components
            this.updateCurrentWeatherDisplay(currentWeather, location);
            this.updateHourlyForecastDisplay(hourlyForecast);
            this.updateDailyForecastDisplay(dailyForecast);
            this.updateAlertsDisplay(alerts);
            this.updateRainPredictionDisplay(hourlyForecast);
            this.updateSevereWeatherDisplay(alerts);

            // Initialize radar map if not already done
            if (!this.radarMap.isInitialized) {
                this.radarMap.initialize('radar-map', location.lat, location.lon, 10);
                this.radarMap.onMapClick((lat, lon) => {
                    this.handleMapClick(lat, lon);
                });
            } else {
                this.radarMap.setCenter(location.lat, location.lon);
            }

        } catch (error) {
            throw error;
        }
    }

    /**
     * Update current weather display
     * @param {CurrentWeather} weather - Current weather data
     * @param {Location} location - Location data
     */
    updateCurrentWeatherDisplay(weather, location) {
        $('#city-name').text(location.getDisplayName());
        $('#current-date').text(Utils.formatDateTime(new Date()));
        $('#temperature').text(weather.getFormattedTemperature());
        $('#description').text(weather.description);
        $('#wind-speed').text(Utils.formatWindSpeed(weather.windSpeed));
        $('#humidity').text(`${Math.round(weather.humidity)}%`);
        $('#pressure').text(Utils.formatPressure(weather.pressure));
        $('#visibility').text(Utils.formatVisibility(weather.visibility));
        $('#uv-index').text(Utils.formatUVIndex(weather.uvIndex));
        $('#feels-like').text(weather.getFormattedFeelsLike());

        // Update weather icon
        const iconElement = $('#weather-icon');
        iconElement.attr('src', weather.getIconUrl());
        iconElement.attr('alt', weather.getIconAlt());

        // Show weather info
        $('#current-weather-info').fadeIn();
    }

    /**
     * Update hourly forecast display
     * @param {HourlyData[]} hourlyData - Hourly forecast data
     */
    updateHourlyForecastDisplay(hourlyData) {
        if (this.forecastDisplay) {
            this.forecastDisplay.render('hourly-forecast-container', hourlyData);
        }
    }

    /**
     * Update daily forecast display
     * @param {DailyData[]} dailyData - Daily forecast data
     */
    updateDailyForecastDisplay(dailyData) {
        if (this.dailyForecastDisplay) {
            this.dailyForecastDisplay.render('daily-forecast-container', dailyData);
        }
    }

    /**
     * Update alerts display
     * @param {WeatherAlert[]} alerts - Weather alerts
     */
    updateAlertsDisplay(alerts) {
        const alertsContainer = $('#weather-alerts');
        alertsContainer.empty();

        if (alerts.length === 0) {
            alertsContainer.hide();
            return;
        }

        alerts.forEach(alert => {
            const alertElement = this.createAlertElement(alert);
            alertsContainer.append(alertElement);
        });

        alertsContainer.show();
    }

    /**
     * Create alert element
     * @param {WeatherAlert} alert - Alert data
     * @returns {jQuery} - Alert element
     */
    createAlertElement(alert) {
        const alertElement = $(`
            <div class="weather-alert ${alert.getColorClass()}" data-alert-id="${alert.id}">
                <div class="alert-header">
                    <i class="fas ${alert.getIcon()}" aria-hidden="true"></i>
                    <h4 class="alert-title">${alert.title}</h4>
                    <button class="alert-dismiss" aria-label="Dismiss alert">&times;</button>
                </div>
                <div class="alert-body">
                    <p class="alert-description">${alert.description}</p>
                    <p class="alert-duration">${alert.getFormattedDuration()}</p>
                    ${alert.instructions.length > 0 ? `
                        <div class="alert-instructions">
                            <strong>Safety Instructions:</strong>
                            <ul>
                                ${alert.instructions.map(instruction => `<li>${instruction}</li>`).join('')}
                            </ul>
                        </div>
                    ` : ''}
                </div>
            </div>
        `);

        // Add dismiss handler
        alertElement.find('.alert-dismiss').on('click', () => {
            this.dismissAlert(alert.id);
        });

        return alertElement;
    }

    /**
     * Update rain prediction display
     * @param {HourlyData[]} hourlyData - Hourly forecast data
     */
    updateRainPredictionDisplay(hourlyData) {
        const prediction = this.predictRainInNext30Minutes(hourlyData);
        
        $('#rain-prediction-message').text(prediction.message);
        $('#rain-confidence').text(`${Math.round(prediction.confidence)}%`);
        $('#rain-intensity').text(prediction.getIntensityDescription());

        // Update UI styling based on prediction
        const predictionCard = $('.rain-prediction');
        predictionCard.removeClass('rain-likely rain-possible rain-unlikely');
        
        if (prediction.willRain) {
            if (prediction.confidence > 70) {
                predictionCard.addClass('rain-likely');
            } else {
                predictionCard.addClass('rain-possible');
            }
        } else {
            predictionCard.addClass('rain-unlikely');
        }
    }

    /**
     * Predict rain in next 30 minutes
     * @param {HourlyData[]} hourlyData - Hourly forecast data
     * @returns {RainPrediction} - Rain prediction object
     */
    predictRainInNext30Minutes(hourlyData) {
        const now = new Date();
        const next30Min = new Date(now.getTime() + 30 * 60 * 1000);
        
        // Filter data for next 30 minutes
        const relevantData = hourlyData.filter(hour => {
            const hourTime = new Date(hour.timestamp);
            return hourTime >= now && hourTime <= next30Min;
        });

        if (relevantData.length === 0) {
            return new RainPrediction({
                willRain: false,
                confidence: 0,
                message: 'No data available for next 30 minutes'
            });
        }

        // Calculate rain probability
        let totalPrecipChance = 0;
        let maxPrecipAmount = 0;
        
        for (const hour of relevantData) {
            totalPrecipChance += hour.precipitationChance;
            maxPrecipAmount = Math.max(maxPrecipAmount, hour.precipitationAmount);
        }

        const avgPrecipChance = totalPrecipChance / relevantData.length;
        const willRain = avgPrecipChance > 30 || maxPrecipAmount > 0.1;
        
        // Generate user-friendly message
        let message;
        if (willRain) {
            const intensity = maxPrecipAmount > 2.5 ? 'heavy' : 
                             maxPrecipAmount > 0.5 ? 'moderate' : 'light';
            message = `${intensity} rain expected in next 30 minutes`;
        } else {
            message = 'No rain expected in next 30 minutes';
        }

        return new RainPrediction({
            willRain,
            confidence: avgPrecipChance,
            intensity: maxPrecipAmount,
            message
        });
    }

    /**
     * Update severe weather display
     * @param {WeatherAlert[]} alerts - Weather alerts
     */
    updateSevereWeatherDisplay(alerts) {
        const severeAlerts = alerts.filter(alert => 
            ['severe', 'extreme'].includes(alert.severity)
        );

        const container = $('#severe-weather-content');
        const noWarningsMsg = $('#no-warnings-message');
        const warningsContainer = $('#warnings-container');

        if (severeAlerts.length === 0) {
            noWarningsMsg.show();
            warningsContainer.hide();
            return;
        }

        noWarningsMsg.hide();
        warningsContainer.empty();

        severeAlerts.forEach(alert => {
            const warningElement = this.createSevereWeatherElement(alert);
            warningsContainer.append(warningElement);
        });

        warningsContainer.show();
    }

    /**
     * Create severe weather element
     * @param {WeatherAlert} alert - Alert data
     * @returns {jQuery} - Warning element
     */
    createSevereWeatherElement(alert) {
        return $(`
            <div class="severe-weather-item ${alert.getColorClass()}">
                <div class="warning-header">
                    <i class="fas ${alert.getIcon()}" aria-hidden="true"></i>
                    <h4>${alert.title}</h4>
                    <span class="severity-badge">${alert.severity.toUpperCase()}</span>
                </div>
                <div class="warning-body">
                    <p>${alert.description}</p>
                    <p class="warning-duration">${alert.getFormattedDuration()}</p>
                    ${alert.instructions.length > 0 ? `
                        <div class="warning-instructions">
                            <strong>Safety Instructions:</strong>
                            <ul>
                                ${alert.instructions.map(instruction => `<li>${instruction}</li>`).join('')}
                            </ul>
                        </div>
                    ` : ''}
                </div>
            </div>
        `);
    }

    /**
     * Start monitoring services
     */
    startMonitoringServices() {
        if (!this.currentLocation) return;

        // Start alert monitoring
        this.alertManager.startMonitoring(
            this.currentLocation,
            this.enabledAlertTypes || [],
            this.weatherService
        );

        // Set up periodic data updates
        this.updateIntervals.set('weather', setInterval(() => {
            this.updateWeatherData();
        }, CONFIG.INTERVALS.WEATHER_UPDATE));

        this.updateIntervals.set('rainPrediction', setInterval(() => {
            this.updateRainPrediction();
        }, CONFIG.INTERVALS.RAIN_PREDICTION));
    }

    /**
     * Handle city search
     */
    async handleCitySearch() {
        const cityName = $('#city-input').val().trim();
        if (!cityName) {
            Utils.showToast('Please enter a city name', 'warning');
            return;
        }

        this.showLoadingOverlay('Searching for city...');

        try {
            const location = await this.locationService.getLocationByCity(cityName);
            await this.updateLocation(location);
            $('#city-input').val(''); // Clear input
        } catch (error) {
            Utils.handleError(error, 'City Search');
        } finally {
            this.hideLoadingOverlay();
        }
    }

    /**
     * Handle location request
     */
    async handleLocationRequest() {
        this.showLoadingOverlay('Getting your location...');

        try {
            const location = await this.locationService.getCurrentLocation();
            await this.updateLocation(location);
        } catch (error) {
            Utils.handleError(error, 'Location Request');
        } finally {
            this.hideLoadingOverlay();
        }
    }

    /**
     * Handle location change
     * @param {Location} newLocation - New location
     */
    async handleLocationChange(newLocation) {
        if (!newLocation || !newLocation.isValid()) return;

        // Only update if location changed significantly
        if (this.currentLocation && 
            this.currentLocation.distanceTo(newLocation) < 1) { // Less than 1km
            return;
        }

        console.log('Location changed:', newLocation.getDisplayName());
        await this.updateLocation(newLocation);
    }

    /**
     * Update location and reload weather data
     * @param {Location} location - New location
     */
    async updateLocation(location) {
        this.currentLocation = location;
        
        // Stop current monitoring
        this.alertManager.stopMonitoring();
        
        // Load new weather data
        await this.loadWeatherData(location);
        
        // Restart monitoring with new location
        this.alertManager.startMonitoring(
            location,
            this.enabledAlertTypes || [],
            this.weatherService
        );

        Utils.showToast(`Weather updated for ${location.getDisplayName()}`, 'success');
    }

    /**
     * Handle weather alert
     * @param {CustomEvent} event - Alert event
     */
    handleWeatherAlert(event) {
        const alert = event.detail.alert;
        
        // Update alerts display
        if (this.currentWeatherData) {
            this.currentWeatherData.alerts.push(alert);
            this.updateAlertsDisplay(this.currentWeatherData.alerts);
        }
    }

    /**
     * Handle alert dismissed
     * @param {CustomEvent} event - Dismiss event
     */
    handleAlertDismissed(event) {
        const alertId = event.detail.alertId;
        this.dismissAlert(alertId);
    }

    /**
     * Dismiss alert
     * @param {string} alertId - Alert ID to dismiss
     */
    dismissAlert(alertId) {
        // Remove from UI
        $(`.weather-alert[data-alert-id="${alertId}"]`).fadeOut(300, function() {
            $(this).remove();
        });

        // Remove from data
        if (this.currentWeatherData) {
            this.currentWeatherData.alerts = this.currentWeatherData.alerts.filter(
                alert => alert.id !== alertId
            );
        }

        // Notify alert manager
        this.alertManager.dismissAlert(alertId);
    }

    /**
     * Handle map click
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     */
    async handleMapClick(lat, lon) {
        try {
            const location = new Location({ lat, lon });
            await this.locationService.enrichLocationData(location);
            await this.updateLocation(location);
        } catch (error) {
            Utils.handleError(error, 'Map Click');
        }
    }

    /**
     * Update weather data
     */
    async updateWeatherData() {
        if (!this.currentLocation) return;

        try {
            await this.loadWeatherData(this.currentLocation);
        } catch (error) {
            console.error('Failed to update weather data:', error);
        }
    }

    /**
     * Update rain prediction
     */
    async updateRainPrediction() {
        if (!this.currentLocation) return;

        try {
            const hourlyData = await this.weatherService.getHourlyForecast(
                this.currentLocation.lat, 
                this.currentLocation.lon, 
                2
            );
            this.updateRainPredictionDisplay(hourlyData);
        } catch (error) {
            console.error('Failed to update rain prediction:', error);
        }
    }

    /**
     * Show loading overlay
     * @param {string} message - Loading message
     */
    showLoadingOverlay(message = 'Loading...') {
        $('#loading-overlay').show();
        $('#loading-overlay p').text(message);
    }

    /**
     * Hide loading overlay
     */
    hideLoadingOverlay() {
        $('#loading-overlay').hide();
    }

    /**
     * Show location prompt
     */
    showLocationPrompt() {
        Utils.showToast('Please search for a city or allow location access', 'info', 8000);
    }

    /**
     * Show initialization error
     * @param {string} message - Error message
     */
    showInitializationError(message) {
        $('body').html(`
            <div class="initialization-error">
                <div class="error-content">
                    <i class="fas fa-exclamation-triangle"></i>
                    <h2>Failed to Initialize Weather App</h2>
                    <p>${message}</p>
                    <button onclick="location.reload()" class="retry-btn">Retry</button>
                </div>
            </div>
        `);
    }

    /**
     * Initialize alert UI
     */
    initializeAlertUI() {
        // Set up alert container
        const alertsContainer = $('#weather-alerts');
        if (!alertsContainer.length) {
            console.warn('Weather alerts container not found');
        }
    }

    /**
     * Initialize rain prediction UI
     */
    initializeRainPredictionUI() {
        // Set up rain prediction container
        const predictionContainer = $('#rain-prediction-content');
        if (!predictionContainer.length) {
            console.warn('Rain prediction container not found');
        }
    }

    /**
     * Pause updates (when tab is hidden)
     */
    pauseUpdates() {
        this.updateIntervals.forEach((interval) => {
            clearInterval(interval);
        });
        this.alertManager.stopMonitoring();
    }

    /**
     * Resume updates (when tab becomes visible)
     */
    resumeUpdates() {
        this.startMonitoringServices();
    }

    /**
     * Destroy the application and clean up resources
     */
    destroy() {
        // Stop all intervals
        this.updateIntervals.forEach((interval) => {
            clearInterval(interval);
        });
        this.updateIntervals.clear();

        // Stop services
        this.alertManager.stopMonitoring();
        this.locationService.stopWatching();

        // Destroy components
        if (this.forecastDisplay) {
            this.forecastDisplay.destroy();
        }
        if (this.dailyForecastDisplay) {
            this.dailyForecastDisplay.destroy();
        }
        if (this.radarMap) {
            this.radarMap.destroy();
        }

        // Remove event listeners
        $(document).off('weatherAlert', this.handleWeatherAlert);
        $(document).off('alertDismissed', this.handleAlertDismissed);

        this.isInitialized = false;
        console.log('Weather application destroyed');
    }
}