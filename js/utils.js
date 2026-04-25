/**
 * Utility functions for Weather Features Application
 * Contains helper functions for data validation, formatting, and common operations
 */

const Utils = {
    /**
     * Validate coordinates are within valid ranges
     * @param {number} lat - Latitude
     * @param {number} lon - Longitude
     * @returns {boolean} - True if coordinates are valid
     */
    validateCoordinates(lat, lon) {
        return lat >= CONFIG.VALIDATION.COORDINATES.LAT_MIN && 
               lat <= CONFIG.VALIDATION.COORDINATES.LAT_MAX &&
               lon >= CONFIG.VALIDATION.COORDINATES.LON_MIN && 
               lon <= CONFIG.VALIDATION.COORDINATES.LON_MAX;
    },

    /**
     * Validate temperature is within realistic range
     * @param {number} temp - Temperature in Celsius
     * @returns {boolean} - True if temperature is valid
     */
    validateTemperature(temp) {
        return temp >= CONFIG.VALIDATION.TEMPERATURE.MIN && 
               temp <= CONFIG.VALIDATION.TEMPERATURE.MAX;
    },

    /**
     * Validate humidity percentage
     * @param {number} humidity - Humidity percentage
     * @returns {boolean} - True if humidity is valid
     */
    validateHumidity(humidity) {
        return humidity >= CONFIG.VALIDATION.HUMIDITY.MIN && 
               humidity <= CONFIG.VALIDATION.HUMIDITY.MAX;
    },

    /**
     * Format temperature with unit
     * @param {number} temp - Temperature value
     * @param {string} unit - Temperature unit ('C' or 'F')
     * @returns {string} - Formatted temperature string
     */
    formatTemperature(temp, unit = 'C') {
        if (!this.validateTemperature(temp)) {
            return 'N/A';
        }
        return `${Math.round(temp)}°${unit}`;
    },

    /**
     * Format wind speed with unit
     * @param {number} speed - Wind speed in m/s
     * @returns {string} - Formatted wind speed string
     */
    formatWindSpeed(speed) {
        if (speed < 0) return 'N/A';
        return `${Math.round(speed * 3.6)} km/h`; // Convert m/s to km/h
    },

    /**
     * Format pressure with unit
     * @param {number} pressure - Pressure in hPa
     * @returns {string} - Formatted pressure string
     */
    formatPressure(pressure) {
        if (pressure <= 0) return 'N/A';
        return `${Math.round(pressure)} hPa`;
    },

    /**
     * Format visibility with unit
     * @param {number} visibility - Visibility in meters
     * @returns {string} - Formatted visibility string
     */
    formatVisibility(visibility) {
        if (visibility <= 0) return 'N/A';
        if (visibility >= 1000) {
            return `${Math.round(visibility / 1000)} km`;
        }
        return `${Math.round(visibility)} m`;
    },

    /**
     * Format UV index with description
     * @param {number} uvIndex - UV index value
     * @returns {string} - Formatted UV index string
     */
    formatUVIndex(uvIndex) {
        if (uvIndex < 0) return 'N/A';
        
        let description = '';
        if (uvIndex <= 2) description = 'Low';
        else if (uvIndex <= 5) description = 'Moderate';
        else if (uvIndex <= 7) description = 'High';
        else if (uvIndex <= 10) description = 'Very High';
        else description = 'Extreme';
        
        return `${Math.round(uvIndex)} (${description})`;
    },

    /**
     * Format date and time
     * @param {Date|string|number} date - Date to format
     * @param {string} format - Moment.js format string
     * @returns {string} - Formatted date string
     */
    formatDateTime(date, format = 'MMMM Do YYYY, h:mm A') {
        return moment(date).format(format);
    },

    /**
     * Get weather icon URL from OpenWeatherMap
     * @param {string} iconCode - Weather icon code
     * @param {string} size - Icon size ('2x' or '4x')
     * @returns {string} - Icon URL
     */
    getWeatherIconUrl(iconCode, size = '4x') {
        return `https://openweathermap.org/img/wn/${iconCode}@${size}.png`;
    },

    /**
     * Get weather icon alt text for accessibility
     * @param {string} description - Weather description
     * @returns {string} - Alt text for screen readers
     */
    getWeatherIconAlt(description) {
        return `Weather icon showing ${description}`;
    },

    /**
     * Debounce function to limit function calls
     * @param {Function} func - Function to debounce
     * @param {number} wait - Wait time in milliseconds
     * @returns {Function} - Debounced function
     */
    debounce(func, wait) {
        let timeout;
        return function executedFunction(...args) {
            const later = () => {
                clearTimeout(timeout);
                func(...args);
            };
            clearTimeout(timeout);
            timeout = setTimeout(later, wait);
        };
    },

    /**
     * Throttle function to limit function calls
     * @param {Function} func - Function to throttle
     * @param {number} limit - Time limit in milliseconds
     * @returns {Function} - Throttled function
     */
    throttle(func, limit) {
        let inThrottle;
        return function() {
            const args = arguments;
            const context = this;
            if (!inThrottle) {
                func.apply(context, args);
                inThrottle = true;
                setTimeout(() => inThrottle = false, limit);
            }
        };
    },

    /**
     * Generate unique ID
     * @returns {string} - Unique identifier
     */
    generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2);
    },

    /**
     * Check if browser supports required features
     * @returns {Object} - Feature support status
     */
    checkBrowserSupport() {
        return {
            geolocation: 'geolocation' in navigator,
            localStorage: typeof(Storage) !== 'undefined',
            notifications: 'Notification' in window,
            fetch: 'fetch' in window,
            serviceWorker: 'serviceWorker' in navigator
        };
    },

    /**
     * Show notification if supported and permitted
     * @param {string} title - Notification title
     * @param {string} body - Notification body
     * @param {Object} options - Additional notification options
     */
    showNotification(title, body, options = {}) {
        if (!('Notification' in window)) {
            console.warn('Notifications not supported');
            return;
        }

        if (Notification.permission === 'granted') {
            new Notification(title, {
                body: body,
                icon: '/favicon.ico',
                badge: '/favicon.ico',
                ...options
            });
        } else if (Notification.permission !== 'denied') {
            Notification.requestPermission().then(permission => {
                if (permission === 'granted') {
                    new Notification(title, {
                        body: body,
                        icon: '/favicon.ico',
                        badge: '/favicon.ico',
                        ...options
                    });
                }
            });
        }
    },

    /**
     * Show toast message in UI
     * @param {string} message - Message to display
     * @param {string} type - Message type ('success', 'error', 'warning', 'info')
     * @param {number} duration - Display duration in milliseconds
     */
    showToast(message, type = 'info', duration = CONFIG.UI.NOTIFICATION_TIMEOUT) {
        const toast = $(`
            <div class="toast toast-${type} animate__animated animate__slideInRight">
                <div class="toast-content">
                    <i class="fas fa-${this.getToastIcon(type)}" aria-hidden="true"></i>
                    <span>${message}</span>
                </div>
                <button class="toast-close" aria-label="Close notification">&times;</button>
            </div>
        `);

        // Add to page
        if (!$('.toast-container').length) {
            $('body').append('<div class="toast-container"></div>');
        }
        $('.toast-container').append(toast);

        // Auto remove
        setTimeout(() => {
            toast.addClass('animate__slideOutRight');
            setTimeout(() => toast.remove(), 300);
        }, duration);

        // Manual close
        toast.find('.toast-close').on('click', () => {
            toast.addClass('animate__slideOutRight');
            setTimeout(() => toast.remove(), 300);
        });
    },

    /**
     * Get appropriate icon for toast type
     * @param {string} type - Toast type
     * @returns {string} - FontAwesome icon name
     */
    getToastIcon(type) {
        const icons = {
            success: 'check-circle',
            error: 'exclamation-circle',
            warning: 'exclamation-triangle',
            info: 'info-circle'
        };
        return icons[type] || 'info-circle';
    },

    /**
     * Handle errors with user-friendly messages
     * @param {Error} error - Error object
     * @param {string} context - Context where error occurred
     */
    handleError(error, context = 'Unknown') {
        console.error(`Error in ${context}:`, error);
        
        let message = CONFIG.ERRORS.NETWORK;
        
        if (error.message.includes('404')) {
            message = CONFIG.ERRORS.CITY_NOT_FOUND;
        } else if (error.message.includes('429')) {
            message = CONFIG.ERRORS.API_LIMIT;
        } else if (error.message.includes('location')) {
            message = CONFIG.ERRORS.LOCATION_DENIED;
        }
        
        this.showToast(message, 'error');
    },

    /**
     * Calculate distance between two coordinates (Haversine formula)
     * @param {number} lat1 - First latitude
     * @param {number} lon1 - First longitude
     * @param {number} lat2 - Second latitude
     * @param {number} lon2 - Second longitude
     * @returns {number} - Distance in kilometers
     */
    calculateDistance(lat1, lon1, lat2, lon2) {
        const R = 6371; // Earth's radius in kilometers
        const dLat = this.toRadians(lat2 - lat1);
        const dLon = this.toRadians(lon2 - lon1);
        const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
                  Math.cos(this.toRadians(lat1)) * Math.cos(this.toRadians(lat2)) *
                  Math.sin(dLon/2) * Math.sin(dLon/2);
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
        return R * c;
    },

    /**
     * Convert degrees to radians
     * @param {number} degrees - Degrees to convert
     * @returns {number} - Radians
     */
    toRadians(degrees) {
        return degrees * (Math.PI / 180);
    }
};