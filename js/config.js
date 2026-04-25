/**
 * Configuration file for Weather Features Application
 * Contains API keys, endpoints, and application settings
 */

const CONFIG = {
    // API Configuration
    API: {
        OPENWEATHER: {
            BASE_URL: 'https://api.openweathermap.org/data/2.5',
            KEY: 'f00c38e0279b7bc85480c3fe775d518c', // Note: In production, use environment variables
            ENDPOINTS: {
                CURRENT: '/weather',
                FORECAST: '/forecast',
                ONECALL: '/onecall'
            }
        },
        RATE_LIMIT: {
            MAX_REQUESTS_PER_MINUTE: 60,
            MAX_REQUESTS_PER_DAY: 1000
        }
    },

    // Cache Configuration
    CACHE: {
        WEATHER_TIMEOUT: 10 * 60 * 1000, // 10 minutes
        RADAR_TIMEOUT: 5 * 60 * 1000,    // 5 minutes
        LOCATION_TIMEOUT: 60 * 60 * 1000, // 1 hour
        MAX_SIZE: 50 * 1024 * 1024       // 50MB
    },

    // Alert Thresholds
    ALERTS: {
        RAIN: {
            PROBABILITY_THRESHOLD: 30, // 30% chance
            AMOUNT_THRESHOLD: 0.1      // 0.1mm
        },
        STORM: {
            WIND_SPEED_THRESHOLD: 50,  // 50 km/h
            CONDITIONS: ['thunderstorm', 'storm']
        },
        HEATWAVE: {
            TEMPERATURE_THRESHOLD: 35, // 35°C
            EXTREME_THRESHOLD: 40      // 40°C
        },
        FLOOD: {
            PRECIPITATION_RATE: 25     // 25mm/hour
        }
    },

    // Update Intervals
    INTERVALS: {
        WEATHER_UPDATE: 10 * 60 * 1000,  // 10 minutes
        ALERT_CHECK: 5 * 60 * 1000,      // 5 minutes
        RADAR_UPDATE: 5 * 60 * 1000,     // 5 minutes
        RAIN_PREDICTION: 5 * 60 * 1000   // 5 minutes
    },

    // UI Configuration
    UI: {
        ANIMATION_DURATION: 300,
        HOURLY_FORECAST_COUNT: 24,
        MAP_DEFAULT_ZOOM: 10,
        NOTIFICATION_TIMEOUT: 5000
    },

    // Validation Rules
    VALIDATION: {
        TEMPERATURE: {
            MIN: -100, // °C
            MAX: 70    // °C
        },
        COORDINATES: {
            LAT_MIN: -90,
            LAT_MAX: 90,
            LON_MIN: -180,
            LON_MAX: 180
        },
        HUMIDITY: {
            MIN: 0,
            MAX: 100
        },
        PRECIPITATION: {
            MIN: 0,
            MAX: 1000 // mm
        }
    },

    // Error Messages
    ERRORS: {
        NETWORK: 'Unable to connect to weather services. Please check your internet connection.',
        LOCATION_DENIED: 'Location access denied. Please enter a city name manually.',
        LOCATION_UNAVAILABLE: 'Location services are not available on this device.',
        CITY_NOT_FOUND: 'City not found. Please check the spelling and try again.',
        API_LIMIT: 'Weather service temporarily unavailable. Please try again later.',
        CACHE_FULL: 'Storage limit reached. Some features may be limited.',
        INVALID_DATA: 'Invalid weather data received. Please try again.'
    },

    // Feature Flags
    FEATURES: {
        GEOLOCATION: true,
        NOTIFICATIONS: true,
        RADAR_MAP: true,
        SEVERE_WEATHER: true,
        RAIN_PREDICTION: true,
        OFFLINE_MODE: true
    }
};

// Freeze configuration to prevent accidental modifications
Object.freeze(CONFIG);