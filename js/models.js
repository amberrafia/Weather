/**
 * Data models for Weather Features Application
 * Contains classes and interfaces for weather data structures
 */

/**
 * Weather Data Model
 * Represents complete weather information for a location
 */
class WeatherData {
    constructor(data = {}) {
        this.location = new Location(data.location);
        this.current = new CurrentWeather(data.current);
        this.hourlyForecast = (data.hourlyForecast || []).map(hour => new HourlyData(hour));
        this.dailyForecast = (data.dailyForecast || []).map(day => new DailyData(day));
        this.alerts = (data.alerts || []).map(alert => new WeatherAlert(alert));
        this.radar = data.radar || null;
        this.timestamp = data.timestamp || Date.now();
    }

    /**
     * Validate the weather data structure
     * @returns {boolean} - True if data is valid
     */
    isValid() {
        return this.location.isValid() && 
               this.current.isValid() && 
               this.current.timestamp <= Date.now() &&
               this.hourlyForecast.every(hour => hour.isValid() && hour.timestamp > this.current.timestamp) &&
               this.dailyForecast.every(day => day.isValid());
    }

    /**
     * Get forecast for specific number of hours
     * @param {number} hours - Number of hours to get
     * @returns {HourlyData[]} - Array of hourly data
     */
    getHourlyForecast(hours = 24) {
        return this.hourlyForecast.slice(0, hours);
    }

    /**
     * Get forecast for specific number of days
     * @param {number} days - Number of days to get
     * @returns {DailyData[]} - Array of daily data
     */
    getDailyForecast(days = 7) {
        return this.dailyForecast.slice(0, days);
    }

    /**
     * Get active alerts
     * @returns {WeatherAlert[]} - Array of active alerts
     */
    getActiveAlerts() {
        const now = new Date();
        return this.alerts.filter(alert => 
            new Date(alert.startTime) <= now && 
            new Date(alert.endTime) >= now
        );
    }
}

/**
 * Location Model
 * Represents geographic location information
 */
class Location {
    constructor(data = {}) {
        this.lat = data.lat || 0;
        this.lon = data.lon || 0;
        this.city = data.city || '';
        this.country = data.country || '';
        this.state = data.state || '';
        this.timezone = data.timezone || '';
    }

    /**
     * Validate location coordinates
     * @returns {boolean} - True if coordinates are valid
     */
    isValid() {
        return Utils.validateCoordinates(this.lat, this.lon);
    }

    /**
     * Get formatted location name
     * @returns {string} - Formatted location string
     */
    getDisplayName() {
        if (this.state) {
            return `${this.city}, ${this.state}, ${this.country}`;
        }
        return `${this.city}, ${this.country}`;
    }

    /**
     * Calculate distance to another location
     * @param {Location} other - Other location
     * @returns {number} - Distance in kilometers
     */
    distanceTo(other) {
        return Utils.calculateDistance(this.lat, this.lon, other.lat, other.lon);
    }
}

/**
 * Current Weather Model
 * Represents current weather conditions
 */
class CurrentWeather {
    constructor(data = {}) {
        this.temperature = data.temperature || 0;
        this.feelsLike = data.feelsLike || data.temperature || 0;
        this.humidity = data.humidity || 0;
        this.windSpeed = data.windSpeed || 0;
        this.windDirection = data.windDirection || 0;
        this.pressure = data.pressure || 0;
        this.visibility = data.visibility || 0;
        this.uvIndex = data.uvIndex || 0;
        this.condition = data.condition || '';
        this.description = data.description || '';
        this.icon = data.icon || '';
        this.timestamp = data.timestamp || Date.now();
    }

    /**
     * Validate current weather data
     * @returns {boolean} - True if data is valid
     */
    isValid() {
        return Utils.validateTemperature(this.temperature) &&
               Utils.validateTemperature(this.feelsLike) &&
               Utils.validateHumidity(this.humidity) &&
               this.windSpeed >= 0 &&
               this.pressure > 0 &&
               this.visibility >= 0 &&
               this.uvIndex >= 0;
    }

    /**
     * Get formatted temperature
     * @returns {string} - Formatted temperature string
     */
    getFormattedTemperature() {
        return Utils.formatTemperature(this.temperature);
    }

    /**
     * Get formatted feels like temperature
     * @returns {string} - Formatted feels like temperature
     */
    getFormattedFeelsLike() {
        return Utils.formatTemperature(this.feelsLike);
    }

    /**
     * Get weather icon URL
     * @returns {string} - Icon URL
     */
    getIconUrl() {
        return Utils.getWeatherIconUrl(this.icon);
    }

    /**
     * Get weather icon alt text
     * @returns {string} - Alt text for accessibility
     */
    getIconAlt() {
        return Utils.getWeatherIconAlt(this.description);
    }
}

/**
 * Hourly Data Model
 * Represents weather data for a specific hour
 */
class HourlyData {
    constructor(data = {}) {
        this.timestamp = data.timestamp || Date.now();
        this.temperature = data.temperature || 0;
        this.feelsLike = data.feelsLike || data.temperature || 0;
        this.humidity = data.humidity || 0;
        this.precipitationChance = data.precipitationChance || 0;
        this.precipitationAmount = data.precipitationAmount || 0;
        this.windSpeed = data.windSpeed || 0;
        this.windDirection = data.windDirection || 0;
        this.condition = data.condition || '';
        this.description = data.description || '';
        this.icon = data.icon || '';
        this.uvIndex = data.uvIndex || 0;
    }

    /**
     * Validate hourly data
     * @returns {boolean} - True if data is valid
     */
    isValid() {
        return Utils.validateTemperature(this.temperature) &&
               Utils.validateHumidity(this.humidity) &&
               this.precipitationChance >= 0 && this.precipitationChance <= 100 &&
               this.precipitationAmount >= 0 &&
               this.windSpeed >= 0 &&
               this.uvIndex >= 0;
    }

    /**
     * Get formatted hour
     * @returns {string} - Formatted hour string
     */
    getFormattedHour() {
        return moment(this.timestamp).format('HH:mm');
    }

    /**
     * Get formatted temperature
     * @returns {string} - Formatted temperature string
     */
    getFormattedTemperature() {
        return Utils.formatTemperature(this.temperature);
    }

    /**
     * Get weather icon URL
     * @returns {string} - Icon URL
     */
    getIconUrl() {
        return Utils.getWeatherIconUrl(this.icon, '2x');
    }

    /**
     * Check if rain is expected
     * @returns {boolean} - True if rain is likely
     */
    isRainExpected() {
        return this.precipitationChance > CONFIG.ALERTS.RAIN.PROBABILITY_THRESHOLD ||
               this.precipitationAmount > CONFIG.ALERTS.RAIN.AMOUNT_THRESHOLD;
    }
}

/**
 * Weather Alert Model
 * Represents weather alerts and warnings
 */
class WeatherAlert {
    constructor(data = {}) {
        this.id = data.id || Utils.generateId();
        this.type = data.type || 'info';
        this.severity = data.severity || 'minor';
        this.title = data.title || '';
        this.description = data.description || '';
        this.startTime = data.startTime || Date.now();
        this.endTime = data.endTime || Date.now() + (60 * 60 * 1000); // Default 1 hour
        this.affectedAreas = data.affectedAreas || [];
        this.instructions = data.instructions || [];
        this.source = data.source || 'system';
    }

    /**
     * Validate alert data
     * @returns {boolean} - True if alert is valid
     */
    isValid() {
        const validTypes = ['rain', 'storm', 'heatwave', 'flood', 'extreme_heat', 'thunderstorm', 'info'];
        const validSeverities = ['minor', 'moderate', 'severe', 'extreme'];
        
        return validTypes.includes(this.type) &&
               validSeverities.includes(this.severity) &&
               new Date(this.startTime) <= new Date(this.endTime) &&
               this.title.length > 0;
    }

    /**
     * Check if alert is currently active
     * @returns {boolean} - True if alert is active
     */
    isActive() {
        const now = Date.now();
        return now >= new Date(this.startTime).getTime() && 
               now <= new Date(this.endTime).getTime();
    }

    /**
     * Get alert priority for sorting
     * @returns {number} - Priority value (higher = more important)
     */
    getPriority() {
        const severityPriority = {
            'extreme': 4,
            'severe': 3,
            'moderate': 2,
            'minor': 1
        };
        
        const typePriority = {
            'extreme_heat': 4,
            'thunderstorm': 4,
            'flood': 3,
            'storm': 3,
            'heatwave': 2,
            'rain': 1,
            'info': 0
        };
        
        return (severityPriority[this.severity] || 0) * 10 + (typePriority[this.type] || 0);
    }

    /**
     * Get alert icon
     * @returns {string} - FontAwesome icon class
     */
    getIcon() {
        const icons = {
            'rain': 'fa-cloud-rain',
            'storm': 'fa-wind',
            'heatwave': 'fa-thermometer-full',
            'flood': 'fa-water',
            'extreme_heat': 'fa-fire',
            'thunderstorm': 'fa-bolt',
            'info': 'fa-info-circle'
        };
        return icons[this.type] || 'fa-exclamation-triangle';
    }

    /**
     * Get alert color class
     * @returns {string} - CSS color class
     */
    getColorClass() {
        const colors = {
            'extreme': 'alert-extreme',
            'severe': 'alert-severe',
            'moderate': 'alert-moderate',
            'minor': 'alert-minor'
        };
        return colors[this.severity] || 'alert-info';
    }

    /**
     * Get formatted duration
     * @returns {string} - Human readable duration
     */
    getFormattedDuration() {
        const start = moment(this.startTime);
        const end = moment(this.endTime);
        
        if (start.isSame(end, 'day')) {
            return `${start.format('HH:mm')} - ${end.format('HH:mm')}`;
        } else {
            return `${start.format('MMM D, HH:mm')} - ${end.format('MMM D, HH:mm')}`;
        }
    }
}

/**
 * Daily Data Model
 * Represents weather data for a specific day
 */
class DailyData {
    constructor(data = {}) {
        this.date = data.date || Date.now();
        this.temperatureHigh = data.temperatureHigh || 0;
        this.temperatureLow = data.temperatureLow || 0;
        this.humidity = data.humidity || 0;
        this.precipitationChance = data.precipitationChance || 0;
        this.precipitationAmount = data.precipitationAmount || 0;
        this.windSpeed = data.windSpeed || 0;
        this.windDirection = data.windDirection || 0;
        this.condition = data.condition || '';
        this.description = data.description || '';
        this.icon = data.icon || '';
        this.uvIndex = data.uvIndex || 0;
        this.sunrise = data.sunrise || null;
        this.sunset = data.sunset || null;
    }

    /**
     * Validate daily data
     * @returns {boolean} - True if data is valid
     */
    isValid() {
        return Utils.validateTemperature(this.temperatureHigh) &&
               Utils.validateTemperature(this.temperatureLow) &&
               this.temperatureHigh >= this.temperatureLow &&
               Utils.validateHumidity(this.humidity) &&
               this.precipitationChance >= 0 && this.precipitationChance <= 100 &&
               this.precipitationAmount >= 0 &&
               this.windSpeed >= 0 &&
               this.uvIndex >= 0;
    }

    /**
     * Get formatted day name
     * @returns {string} - Formatted day name
     */
    getFormattedDayName() {
        const date = moment(this.date);
        const today = moment();
        const tomorrow = moment().add(1, 'day');
        
        if (date.isSame(today, 'day')) {
            return 'Today';
        } else if (date.isSame(tomorrow, 'day')) {
            return 'Tomorrow';
        } else {
            return date.format('ddd');
        }
    }

    /**
     * Get formatted date
     * @returns {string} - Formatted date string
     */
    getFormattedDate() {
        return moment(this.date).format('MMM D');
    }

    /**
     * Get formatted high temperature
     * @returns {string} - Formatted high temperature string
     */
    getFormattedHighTemp() {
        return Utils.formatTemperature(this.temperatureHigh);
    }

    /**
     * Get formatted low temperature
     * @returns {string} - Formatted low temperature string
     */
    getFormattedLowTemp() {
        return Utils.formatTemperature(this.temperatureLow);
    }

    /**
     * Get weather icon URL
     * @returns {string} - Icon URL
     */
    getIconUrl() {
        return Utils.getWeatherIconUrl(this.icon, '2x');
    }

    /**
     * Get precipitation chance class for styling
     * @returns {string} - CSS class name
     */
    getPrecipitationClass() {
        if (this.precipitationChance >= 70) return 'high';
        if (this.precipitationChance >= 30) return 'medium';
        return 'low';
    }

    /**
     * Check if rain is expected
     * @returns {boolean} - True if rain is likely
     */
    isRainExpected() {
        return this.precipitationChance > CONFIG.ALERTS.RAIN.PROBABILITY_THRESHOLD ||
               this.precipitationAmount > CONFIG.ALERTS.RAIN.AMOUNT_THRESHOLD;
    }

    /**
     * Get formatted sunrise time
     * @returns {string} - Formatted sunrise time
     */
    getFormattedSunrise() {
        return this.sunrise ? moment(this.sunrise).format('HH:mm') : 'N/A';
    }

    /**
     * Get formatted sunset time
     * @returns {string} - Formatted sunset time
     */
    getFormattedSunset() {
        return this.sunset ? moment(this.sunset).format('HH:mm') : 'N/A';
    }
}

/**
 * Rain Prediction Model
 * Represents rain prediction for next 30 minutes
 */
class RainPrediction {
    constructor(data = {}) {
        this.willRain = data.willRain || false;
        this.confidence = data.confidence || 0;
        this.intensity = data.intensity || 0;
        this.timeToRain = data.timeToRain || null; // minutes
        this.message = data.message || '';
        this.timestamp = data.timestamp || Date.now();
    }

    /**
     * Validate rain prediction
     * @returns {boolean} - True if prediction is valid
     */
    isValid() {
        return this.confidence >= 0 && this.confidence <= 100 &&
               this.intensity >= 0 &&
               (this.timeToRain === null || this.timeToRain >= 0);
    }

    /**
     * Get intensity description
     * @returns {string} - Human readable intensity
     */
    getIntensityDescription() {
        if (this.intensity === 0) return 'No rain';
        if (this.intensity <= 0.5) return 'Light rain';
        if (this.intensity <= 2.5) return 'Moderate rain';
        return 'Heavy rain';
    }

    /**
     * Get confidence description
     * @returns {string} - Human readable confidence
     */
    getConfidenceDescription() {
        if (this.confidence >= 80) return 'Very likely';
        if (this.confidence >= 60) return 'Likely';
        if (this.confidence >= 40) return 'Possible';
        if (this.confidence >= 20) return 'Unlikely';
        return 'Very unlikely';
    }

    /**
     * Check if prediction should trigger notification
     * @returns {boolean} - True if should notify
     */
    shouldNotify() {
        return this.willRain && this.confidence > 70;
    }
}