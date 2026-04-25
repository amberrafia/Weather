/**
 * Alert Manager
 * Monitor weather conditions and trigger notifications for severe weather
 */
class AlertManager {
    constructor() {
        this.isMonitoring = false;
        this.monitoringInterval = null;
        this.alertTypes = new Map();
        this.activeAlerts = new Map();
        this.alertHistory = [];
        this.location = null;
        this.weatherService = null;
        
        // Initialize default alert types
        this.initializeDefaultAlerts();
    }

    /**
     * Initialize default alert configurations
     */
    initializeDefaultAlerts() {
        this.addAlertType('rain', {
            threshold: CONFIG.ALERTS.RAIN.PROBABILITY_THRESHOLD,
            callback: (data) => this.handleRainAlert(data)
        });

        this.addAlertType('storm', {
            threshold: CONFIG.ALERTS.STORM.WIND_SPEED_THRESHOLD,
            callback: (data) => this.handleStormAlert(data)
        });

        this.addAlertType('heatwave', {
            threshold: CONFIG.ALERTS.HEATWAVE.TEMPERATURE_THRESHOLD,
            callback: (data) => this.handleHeatwaveAlert(data)
        });

        this.addAlertType('extreme_heat', {
            threshold: CONFIG.ALERTS.HEATWAVE.EXTREME_THRESHOLD,
            callback: (data) => this.handleExtremeHeatAlert(data)
        });

        this.addAlertType('thunderstorm', {
            threshold: 0, // Triggered by weather condition
            callback: (data) => this.handleThunderstormAlert(data)
        });

        this.addAlertType('flood', {
            threshold: CONFIG.ALERTS.FLOOD.PRECIPITATION_RATE,
            callback: (data) => this.handleFloodAlert(data)
        });
    }

    /**
     * Start monitoring weather conditions
     * @param {Location} location - Location to monitor
     * @param {string[]} alertTypes - Array of alert types to monitor
     * @param {WeatherService} weatherService - Weather service instance
     */
    startMonitoring(location, alertTypes = [], weatherService = null) {
        if (this.isMonitoring) {
            this.stopMonitoring();
        }

        this.location = location;
        this.weatherService = weatherService || new WeatherService();
        
        // Enable specified alert types or all by default
        if (alertTypes.length > 0) {
            this.alertTypes.forEach((config, type) => {
                config.enabled = alertTypes.includes(type);
            });
        } else {
            this.alertTypes.forEach((config) => {
                config.enabled = true;
            });
        }

        this.isMonitoring = true;
        
        // Initial check
        this.checkConditions();
        
        // Set up periodic monitoring
        this.monitoringInterval = setInterval(() => {
            this.checkConditions();
        }, CONFIG.INTERVALS.ALERT_CHECK);

        console.log('Alert monitoring started for', location.getDisplayName());
    }

    /**
     * Stop monitoring weather conditions
     */
    stopMonitoring() {
        if (this.monitoringInterval) {
            clearInterval(this.monitoringInterval);
            this.monitoringInterval = null;
        }
        
        this.isMonitoring = false;
        console.log('Alert monitoring stopped');
    }

    /**
     * Add or update alert type configuration
     * @param {string} type - Alert type
     * @param {Object} config - Alert configuration
     */
    addAlertType(type, config) {
        this.alertTypes.set(type, {
            threshold: config.threshold,
            callback: config.callback,
            enabled: config.enabled !== false,
            lastTriggered: 0,
            cooldown: config.cooldown || 30 * 60 * 1000 // 30 minutes default cooldown
        });
    }

    /**
     * Remove alert type
     * @param {string} type - Alert type to remove
     */
    removeAlertType(type) {
        this.alertTypes.delete(type);
        this.activeAlerts.delete(type);
    }

    /**
     * Check weather conditions and trigger alerts
     */
    async checkConditions() {
        if (!this.location || !this.weatherService) {
            return;
        }

        try {
            const [currentWeather, hourlyForecast] = await Promise.all([
                this.weatherService.getCurrentWeather(this.location.lat, this.location.lon),
                this.weatherService.getHourlyForecast(this.location.lat, this.location.lon, 6)
            ]);

            // Check each alert type
            for (const [type, config] of this.alertTypes) {
                if (!config.enabled) continue;

                const now = Date.now();
                if (now - config.lastTriggered < config.cooldown) {
                    continue; // Still in cooldown period
                }

                let shouldTrigger = false;
                let alertData = null;

                switch (type) {
                    case 'rain':
                        const rainCheck = this.checkRainConditions(currentWeather, hourlyForecast, config.threshold);
                        shouldTrigger = rainCheck.shouldTrigger;
                        alertData = rainCheck.data;
                        break;

                    case 'storm':
                        const stormCheck = this.checkStormConditions(currentWeather, config.threshold);
                        shouldTrigger = stormCheck.shouldTrigger;
                        alertData = stormCheck.data;
                        break;

                    case 'heatwave':
                        const heatCheck = this.checkHeatwaveConditions(currentWeather, config.threshold);
                        shouldTrigger = heatCheck.shouldTrigger;
                        alertData = heatCheck.data;
                        break;

                    case 'extreme_heat':
                        const extremeHeatCheck = this.checkExtremeHeatConditions(currentWeather, config.threshold);
                        shouldTrigger = extremeHeatCheck.shouldTrigger;
                        alertData = extremeHeatCheck.data;
                        break;

                    case 'thunderstorm':
                        const thunderCheck = this.checkThunderstormConditions(currentWeather, hourlyForecast);
                        shouldTrigger = thunderCheck.shouldTrigger;
                        alertData = thunderCheck.data;
                        break;

                    case 'flood':
                        const floodCheck = this.checkFloodConditions(hourlyForecast, config.threshold);
                        shouldTrigger = floodCheck.shouldTrigger;
                        alertData = floodCheck.data;
                        break;
                }

                if (shouldTrigger && alertData) {
                    this.triggerAlert(type, alertData);
                    config.lastTriggered = now;
                }
            }

        } catch (error) {
            console.error('Error checking weather conditions:', error);
        }
    }

    /**
     * Check rain conditions
     * @param {CurrentWeather} current - Current weather
     * @param {HourlyData[]} hourly - Hourly forecast
     * @param {number} threshold - Rain probability threshold
     * @returns {Object} - Check result
     */
    checkRainConditions(current, hourly, threshold) {
        const nextTwoHours = hourly.slice(0, 2);
        
        for (const hour of nextTwoHours) {
            if (hour.precipitationChance > threshold) {
                return {
                    shouldTrigger: true,
                    data: {
                        probability: hour.precipitationChance,
                        timeToRain: Math.round((hour.timestamp - Date.now()) / (60 * 1000)),
                        intensity: hour.precipitationAmount,
                        hour: hour
                    }
                };
            }
        }

        return { shouldTrigger: false, data: null };
    }

    /**
     * Check storm conditions
     * @param {CurrentWeather} current - Current weather
     * @param {number} threshold - Wind speed threshold in km/h
     * @returns {Object} - Check result
     */
    checkStormConditions(current, threshold) {
        const windSpeedKmh = current.windSpeed * 3.6; // Convert m/s to km/h
        
        if (windSpeedKmh > threshold) {
            return {
                shouldTrigger: true,
                data: {
                    windSpeed: windSpeedKmh,
                    windDirection: current.windDirection,
                    current: current
                }
            };
        }

        return { shouldTrigger: false, data: null };
    }

    /**
     * Check heatwave conditions
     * @param {CurrentWeather} current - Current weather
     * @param {number} threshold - Temperature threshold
     * @returns {Object} - Check result
     */
    checkHeatwaveConditions(current, threshold) {
        if (current.temperature > threshold && current.temperature <= CONFIG.ALERTS.HEATWAVE.EXTREME_THRESHOLD) {
            return {
                shouldTrigger: true,
                data: {
                    temperature: current.temperature,
                    feelsLike: current.feelsLike,
                    current: current
                }
            };
        }

        return { shouldTrigger: false, data: null };
    }

    /**
     * Check extreme heat conditions
     * @param {CurrentWeather} current - Current weather
     * @param {number} threshold - Temperature threshold
     * @returns {Object} - Check result
     */
    checkExtremeHeatConditions(current, threshold) {
        if (current.temperature > threshold) {
            return {
                shouldTrigger: true,
                data: {
                    temperature: current.temperature,
                    feelsLike: current.feelsLike,
                    current: current
                }
            };
        }

        return { shouldTrigger: false, data: null };
    }

    /**
     * Check thunderstorm conditions
     * @param {CurrentWeather} current - Current weather
     * @param {HourlyData[]} hourly - Hourly forecast
     * @returns {Object} - Check result
     */
    checkThunderstormConditions(current, hourly) {
        // Check current conditions
        if (current.condition.toLowerCase().includes('thunderstorm') || 
            current.condition.toLowerCase().includes('storm')) {
            return {
                shouldTrigger: true,
                data: {
                    condition: current.condition,
                    description: current.description,
                    current: current
                }
            };
        }

        // Check next 2 hours
        const nextTwoHours = hourly.slice(0, 2);
        for (const hour of nextTwoHours) {
            if (hour.condition.toLowerCase().includes('thunderstorm') || 
                hour.condition.toLowerCase().includes('storm')) {
                return {
                    shouldTrigger: true,
                    data: {
                        condition: hour.condition,
                        description: hour.description,
                        timeToStorm: Math.round((hour.timestamp - Date.now()) / (60 * 1000)),
                        hour: hour
                    }
                };
            }
        }

        return { shouldTrigger: false, data: null };
    }

    /**
     * Check flood conditions
     * @param {HourlyData[]} hourly - Hourly forecast
     * @param {number} threshold - Precipitation rate threshold
     * @returns {Object} - Check result
     */
    checkFloodConditions(hourly, threshold) {
        for (const hour of hourly) {
            // Convert 3-hour precipitation to hourly rate
            const hourlyRate = hour.precipitationAmount / 3;
            
            if (hourlyRate > threshold) {
                return {
                    shouldTrigger: true,
                    data: {
                        precipitationRate: hourlyRate,
                        totalAmount: hour.precipitationAmount,
                        timeToFlood: Math.round((hour.timestamp - Date.now()) / (60 * 1000)),
                        hour: hour
                    }
                };
            }
        }

        return { shouldTrigger: false, data: null };
    }

    /**
     * Trigger alert with specified type and data
     * @param {string} alertType - Type of alert
     * @param {Object} data - Alert data
     */
    triggerAlert(alertType, data) {
        const config = this.alertTypes.get(alertType);
        if (!config) return;

        // Create alert object
        const alert = this.createAlertFromType(alertType, data);
        
        // Store active alert
        this.activeAlerts.set(alert.id, alert);
        
        // Add to history
        this.alertHistory.push(alert);
        
        // Limit history size
        if (this.alertHistory.length > 50) {
            this.alertHistory = this.alertHistory.slice(-50);
        }

        // Call callback
        if (config.callback && typeof config.callback === 'function') {
            config.callback(data);
        }

        // Show notification
        this.showAlertNotification(alert);
        
        // Trigger UI update
        this.updateAlertUI(alert);

        console.log(`Alert triggered: ${alertType}`, data);
    }

    /**
     * Create alert object from type and data
     * @param {string} type - Alert type
     * @param {Object} data - Alert data
     * @returns {WeatherAlert} - Created alert
     */
    createAlertFromType(type, data) {
        const now = Date.now();
        let alert;

        switch (type) {
            case 'rain':
                alert = new WeatherAlert({
                    type: 'rain',
                    severity: data.probability > 70 ? 'moderate' : 'minor',
                    title: 'Rain Alert',
                    description: `${Math.round(data.probability)}% chance of rain in ${data.timeToRain} minutes`,
                    startTime: now,
                    endTime: data.hour.timestamp + (60 * 60 * 1000),
                    instructions: ['Carry an umbrella', 'Plan indoor activities']
                });
                break;

            case 'storm':
                alert = new WeatherAlert({
                    type: 'storm',
                    severity: 'moderate',
                    title: 'High Wind Warning',
                    description: `Strong winds detected: ${Math.round(data.windSpeed)} km/h`,
                    startTime: now,
                    endTime: now + (2 * 60 * 60 * 1000),
                    instructions: ['Secure outdoor objects', 'Avoid driving high-profile vehicles']
                });
                break;

            case 'heatwave':
                alert = new WeatherAlert({
                    type: 'heatwave',
                    severity: 'severe',
                    title: 'Heat Wave Warning',
                    description: `High temperature: ${Utils.formatTemperature(data.temperature)}`,
                    startTime: now,
                    endTime: now + (4 * 60 * 60 * 1000),
                    instructions: ['Stay hydrated', 'Avoid outdoor activities', 'Stay in shade']
                });
                break;

            case 'extreme_heat':
                alert = new WeatherAlert({
                    type: 'extreme_heat',
                    severity: 'extreme',
                    title: 'Extreme Heat Warning',
                    description: `Dangerous temperature: ${Utils.formatTemperature(data.temperature)}`,
                    startTime: now,
                    endTime: now + (6 * 60 * 60 * 1000),
                    instructions: ['Stay indoors', 'Drink plenty of water', 'Check on elderly']
                });
                break;

            case 'thunderstorm':
                alert = new WeatherAlert({
                    type: 'thunderstorm',
                    severity: 'severe',
                    title: 'Thunderstorm Warning',
                    description: data.timeToStorm ? 
                        `Thunderstorm expected in ${data.timeToStorm} minutes` :
                        'Thunderstorm in progress',
                    startTime: now,
                    endTime: now + (2 * 60 * 60 * 1000),
                    instructions: ['Stay indoors', 'Avoid electrical appliances', 'Stay away from windows']
                });
                break;

            case 'flood':
                alert = new WeatherAlert({
                    type: 'flood',
                    severity: 'severe',
                    title: 'Flood Warning',
                    description: `Heavy rainfall expected: ${Math.round(data.precipitationRate)}mm/hour`,
                    startTime: now,
                    endTime: now + (4 * 60 * 60 * 1000),
                    instructions: ['Avoid low-lying areas', 'Do not drive through flooded roads']
                });
                break;

            default:
                alert = new WeatherAlert({
                    type: type,
                    severity: 'minor',
                    title: 'Weather Alert',
                    description: 'Weather conditions require attention',
                    startTime: now,
                    endTime: now + (60 * 60 * 1000)
                });
        }

        return alert;
    }

    /**
     * Show browser notification for alert
     * @param {WeatherAlert} alert - Alert to show
     */
    showAlertNotification(alert) {
        if (!CONFIG.FEATURES.NOTIFICATIONS) return;

        Utils.showNotification(
            alert.title,
            alert.description,
            {
                icon: this.getAlertIcon(alert.type),
                tag: alert.type, // Prevent duplicate notifications
                requireInteraction: alert.severity === 'extreme'
            }
        );
    }

    /**
     * Update alert UI
     * @param {WeatherAlert} alert - Alert to display
     */
    updateAlertUI(alert) {
        // Trigger custom event for UI components to listen to
        const event = new CustomEvent('weatherAlert', {
            detail: { alert: alert }
        });
        document.dispatchEvent(event);
    }

    /**
     * Get alert icon path
     * @param {string} type - Alert type
     * @returns {string} - Icon path
     */
    getAlertIcon(type) {
        // Return appropriate icon path for notifications
        return '/favicon.ico'; // Fallback to favicon
    }

    /**
     * Dismiss alert
     * @param {string} alertId - Alert ID to dismiss
     */
    dismissAlert(alertId) {
        this.activeAlerts.delete(alertId);
        
        // Trigger UI update
        const event = new CustomEvent('alertDismissed', {
            detail: { alertId: alertId }
        });
        document.dispatchEvent(event);
    }

    /**
     * Get all active alerts
     * @returns {WeatherAlert[]} - Array of active alerts
     */
    getActiveAlerts() {
        return Array.from(this.activeAlerts.values())
            .filter(alert => alert.isActive())
            .sort((a, b) => b.getPriority() - a.getPriority());
    }

    /**
     * Get alert history
     * @returns {WeatherAlert[]} - Array of historical alerts
     */
    getAlertHistory() {
        return [...this.alertHistory].reverse(); // Most recent first
    }

    /**
     * Clear alert history
     */
    clearHistory() {
        this.alertHistory = [];
    }

    // Default alert handlers
    handleRainAlert(data) {
        console.log('Rain alert triggered:', data);
    }

    handleStormAlert(data) {
        console.log('Storm alert triggered:', data);
    }

    handleHeatwaveAlert(data) {
        console.log('Heatwave alert triggered:', data);
    }

    handleExtremeHeatAlert(data) {
        console.log('Extreme heat alert triggered:', data);
    }

    handleThunderstormAlert(data) {
        console.log('Thunderstorm alert triggered:', data);
    }

    handleFloodAlert(data) {
        console.log('Flood alert triggered:', data);
    }
}