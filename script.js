/**
 * Main application initialization script
 * Initializes the Weather Features application when DOM is ready
 */

// Global weather app instance
let weatherApp = null;

/**
 * Test API connectivity and key validity
 */
async function testAPIConnection() {
    const testUrl = `${CONFIG.API.OPENWEATHER.BASE_URL}/weather?q=London&appid=${CONFIG.API.OPENWEATHER.KEY}`;
    
    try {
        console.log('Testing API connection...');
        console.log('Test URL:', testUrl);
        
        const response = await fetch(testUrl);
        console.log('API test response status:', response.status);
        
        if (response.ok) {
            const data = await response.json();
            console.log('✅ API connection successful, sample data:', data.name, data.main.temp + '°C');
            return true;
        } else {
            console.error('❌ API connection failed:', response.status, response.statusText);
            if (response.status === 401) {
                console.error('Invalid API key detected');
            } else if (response.status === 429) {
                console.error('API rate limit exceeded');
            }
            return false;
        }
    } catch (error) {
        console.error('❌ API test failed:', error);
        return false;
    }
}

$(document).ready(async function () {
    console.log('Initializing Weather Features Application...');
    
    // Test API connection first
    const apiWorking = await testAPIConnection();
    
    if (!apiWorking) {
        console.log('API connection failed, using fallback mode');
        showFallbackInterface();
        return;
    }
    
    console.log('API is working, attempting to initialize WeatherApp...');
    
    try {
        // Create weather app instance
        weatherApp = new WeatherApp();
        
        // Initialize the application
        const success = await weatherApp.initialize('app-container', {
            apiKey: CONFIG.API.OPENWEATHER.KEY,
            units: 'metric',
            language: 'en',
            alertTypes: ['rain', 'storm', 'heatwave', 'thunderstorm'],
            cacheTimeout: 10 // minutes
        });
        
        if (!success) {
            console.error('WeatherApp initialization returned false, using fallback mode');
            showFallbackInterface();
        } else {
            console.log('WeatherApp initialized successfully');
        }
        
    } catch (error) {
        console.error('Error during WeatherApp initialization:', error);
        console.log('Falling back to simple weather interface');
        showFallbackInterface();
    }
});

/**
 * Show fallback interface if main app fails to load
 */
function showFallbackInterface() {
    console.log('Loading fallback weather interface...');
    
    // Debug: Check if required elements exist
    console.log('Checking required DOM elements...');
    const requiredElements = [
        '#city-input',
        '#city-input-btn', 
        '#location-btn',
        '#loading-overlay',
        '#current-weather-info'
    ];
    
    requiredElements.forEach(selector => {
        const element = $(selector);
        console.log(`${selector}: ${element.length > 0 ? '✅ Found' : '❌ Missing'}`);
    });
    
    // Initialize basic weather functionality as fallback
    initializeFallbackWeather();
}

/**
 * Simple toast notification function for fallback mode
 */
function showSimpleToast(message, type = 'info') {
    console.log(`Toast (${type}):`, message);
    
    // Create toast element
    const toast = $(`
        <div class="simple-toast toast-${type}" style="
            position: fixed;
            top: 20px;
            right: 20px;
            background: ${type === 'error' ? '#dc3545' : type === 'success' ? '#28a745' : '#17a2b8'};
            color: white;
            padding: 15px 20px;
            border-radius: 5px;
            z-index: 10000;
            max-width: 300px;
            box-shadow: 0 4px 6px rgba(0,0,0,0.1);
        ">
            ${message}
        </div>
    `);
    
    $('body').append(toast);
    
    // Auto remove after 5 seconds
    setTimeout(() => {
        toast.fadeOut(300, () => toast.remove());
    }, 5000);
}

/**
 * Initialize basic weather functionality as fallback
 */
function initializeFallbackWeather() {
    const url = 'https://api.openweathermap.org/data/2.5/weather';
    const apiKey = CONFIG.API.OPENWEATHER.KEY;

    console.log('Initializing fallback weather with API key:', apiKey.substring(0, 8) + '...');

    // Wait for DOM to be ready and ensure elements exist
    setTimeout(() => {
        console.log('Setting up fallback event handlers...');
        
        // Check if elements exist
        const cityInput = $('#city-input');
        const cityButton = $('#city-input-btn');
        const locationButton = $('#location-btn');
        
        console.log('Elements found:', {
            cityInput: cityInput.length,
            cityButton: cityButton.length,
            locationButton: locationButton.length
        });
        
        if (cityInput.length === 0) {
            console.error('❌ City input element not found!');
            return;
        }
        
        if (cityButton.length === 0) {
            console.error('❌ City button element not found!');
            return;
        }
        
        // Remove any existing handlers first
        cityInput.off('keypress');
        cityButton.off('click');
        locationButton.off('click');
        
        // Add enter key support
        cityInput.on('keypress', function(e) {
            console.log('Key pressed:', e.which);
            if (e.which === 13) {
                e.preventDefault();
                cityButton.trigger('click');
            }
        });
        
        // Button click handler
        cityButton.on('click', function(e) {
            e.preventDefault();
            let cityName = cityInput.val().trim();
            console.log('🔍 Search button clicked for city:', cityName);
            if (cityName) {
                weatherFn(cityName);
            } else {
                showSimpleToast('Please enter a city name', 'warning');
            }
        });
        
        // Location button handler
        locationButton.on('click', function(e) {
            e.preventDefault();
            console.log('📍 Location button clicked');
            if ('geolocation' in navigator) {
                showSimpleToast('Getting your location...', 'info');
                navigator.geolocation.getCurrentPosition(
                    (position) => {
                        console.log('Location obtained:', position.coords);
                        weatherFnByCoords(position.coords.latitude, position.coords.longitude);
                    },
                    (error) => {
                        console.error('Geolocation error:', error);
                        showSimpleToast('Unable to get your location. Please search for a city.', 'error');
                    },
                    {
                        timeout: 10000,
                        enableHighAccuracy: false
                    }
                );
            } else {
                showSimpleToast('Geolocation is not supported by your browser', 'error');
            }
        });

        console.log('✅ Event handlers attached successfully');
        
        // Test button functionality
        console.log('🧪 Testing button click programmatically...');
        setTimeout(() => {
            console.log('Triggering test search for London...');
            cityInput.val('London');
            cityButton.trigger('click');
        }, 1000);
        
    }, 500); // Give DOM time to fully load

    async function weatherFn(cName) {
        const temp = `${url}?q=${cName}&appid=${apiKey}&units=metric`;
        console.log('Fetching weather for:', cName);
        console.log('API URL:', temp);
        
        try {
            $('#loading-overlay').show();
            
            const res = await fetch(temp);
            console.log('Response status:', res.status);
            console.log('Response headers:', res.headers);
            
            if (res.ok) {
                const data = await res.json();
                console.log('Weather data received:', data);
                weatherShowFn(data);
                // Try to load forecast data
                await loadBasicForecast(data.coord.lat, data.coord.lon);
                showSimpleToast(`Weather loaded for ${data.name}!`, 'success');
            } else {
                const errorData = await res.json().catch(() => ({}));
                console.error('API Error:', res.status, errorData);
                
                if (res.status === 404) {
                    showSimpleToast('City not found. Please check the spelling and try again.', 'error');
                } else if (res.status === 401) {
                    showSimpleToast('Invalid API key. Please check configuration.', 'error');
                } else if (res.status === 429) {
                    showSimpleToast('Too many requests. Please try again later.', 'error');
                } else {
                    showSimpleToast(`Weather service error: ${res.status}`, 'error');
                }
            }
        } catch (error) {
            console.error('Network error fetching weather data:', error);
            if (error.name === 'TypeError' && error.message.includes('fetch')) {
                showSimpleToast('Network error. Please check your internet connection.', 'error');
            } else {
                showSimpleToast('Unable to connect to weather service. Please try again.', 'error');
            }
        } finally {
            $('#loading-overlay').hide();
        }
    }

    async function weatherFnByCoords(lat, lon) {
        const temp = `${url}?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`;
        try {
            $('#loading-overlay').show();
            const res = await fetch(temp);
            const data = await res.json();
            if (res.ok) {
                weatherShowFn(data);
                // Try to load forecast data
                await loadBasicForecast(lat, lon);
            } else {
                showSimpleToast('Unable to get weather for your location', 'error');
            }
        } catch (error) {
            console.error('Error fetching weather data:', error);
            showSimpleToast('Unable to fetch weather data. Please try again.', 'error');
        } finally {
            $('#loading-overlay').hide();
        }
    }

    async function loadBasicForecast(lat, lon) {
        try {
            const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`;
            const response = await fetch(forecastUrl);
            
            if (response.ok) {
                const data = await response.json();
                showBasicHourlyForecast(data.list.slice(0, 8)); // Next 24 hours (8 * 3-hour intervals)
                showBasicDailyForecast(data.list);
                $('.hourly-forecast-section, .daily-forecast-section').show();
            }
        } catch (error) {
            console.error('Error loading forecast:', error);
        }
    }

    function showBasicHourlyForecast(hourlyData) {
        const container = $('#hourly-forecast-container');
        container.empty();
        
        hourlyData.forEach(hour => {
            const time = moment(hour.dt * 1000).format('HH:mm');
            const temp = Math.round(hour.main.temp);
            const icon = `https://openweathermap.org/img/wn/${hour.weather[0].icon}@2x.png`;
            const condition = hour.weather[0].description;
            const precipitation = Math.round((hour.pop || 0) * 100);
            
            const hourElement = $(`
                <div class="hourly-item">
                    <div class="hour-time">
                        <span class="time">${time}</span>
                    </div>
                    <div class="hour-weather">
                        <img src="${icon}" alt="${condition}" class="hour-icon">
                        <span class="hour-condition">${condition}</span>
                    </div>
                    <div class="hour-temperature">
                        <span class="temp-main">${temp}°C</span>
                    </div>
                    <div class="hour-details">
                        <div class="detail-row">
                            <i class="fas fa-tint"></i>
                            <span>${precipitation}%</span>
                        </div>
                    </div>
                </div>
            `);
            
            container.append(hourElement);
        });
    }

    function showBasicDailyForecast(forecastData) {
        const container = $('#daily-forecast-container');
        container.empty();
        
        // Group by day
        const dailyMap = new Map();
        
        forecastData.forEach(item => {
            const date = moment(item.dt * 1000).startOf('day').format('YYYY-MM-DD');
            
            if (!dailyMap.has(date)) {
                dailyMap.set(date, {
                    date: moment(item.dt * 1000).startOf('day'),
                    temps: [],
                    conditions: [],
                    icons: [],
                    precipitation: []
                });
            }
            
            const dayData = dailyMap.get(date);
            dayData.temps.push(item.main.temp);
            dayData.conditions.push(item.weather[0].description);
            dayData.icons.push(item.weather[0].icon);
            dayData.precipitation.push((item.pop || 0) * 100);
        });
        
        // Convert to daily items (limit to 5 days)
        Array.from(dailyMap.values()).slice(0, 5).forEach(day => {
            const dayName = day.date.isSame(moment(), 'day') ? 'Today' : 
                           day.date.isSame(moment().add(1, 'day'), 'day') ? 'Tomorrow' : 
                           day.date.format('ddd');
            const dateStr = day.date.format('MMM D');
            const highTemp = Math.round(Math.max(...day.temps));
            const lowTemp = Math.round(Math.min(...day.temps));
            const avgPrecip = Math.round(day.precipitation.reduce((a, b) => a + b, 0) / day.precipitation.length);
            
            // Get most common icon
            const iconCounts = {};
            day.icons.forEach(icon => {
                iconCounts[icon] = (iconCounts[icon] || 0) + 1;
            });
            const mostCommonIcon = Object.keys(iconCounts).reduce((a, b) => 
                iconCounts[a] > iconCounts[b] ? a : b
            );
            
            const iconUrl = `https://openweathermap.org/img/wn/${mostCommonIcon}@2x.png`;
            const condition = day.conditions[0];
            
            const dailyElement = $(`
                <div class="daily-item">
                    <div class="daily-day">
                        <span class="day-name">${dayName}</span>
                        <span class="day-date">${dateStr}</span>
                    </div>
                    <div class="daily-weather">
                        <img src="${iconUrl}" alt="${condition}" class="daily-icon">
                        <span class="daily-condition">${condition}</span>
                    </div>
                    <div class="daily-temperature">
                        <span class="temp-high">${highTemp}°C</span>
                        <span class="temp-low">${lowTemp}°C</span>
                    </div>
                    <div class="daily-details">
                        <div class="daily-detail">
                            <i class="fas fa-tint"></i>
                            <span class="detail-label-small">Rain</span>
                            <span class="detail-value-small precipitation-chance">${avgPrecip}%</span>
                        </div>
                    </div>
                </div>
            `);
            
            container.append(dailyElement);
        });
    }

    function weatherShowFn(data) {
        $('#city-name').text(data.name + ', ' + data.sys.country);
        $('#current-date').text(moment().format('MMMM Do YYYY, h:mm A'));
        $('#temperature').html(`${Math.round(data.main.temp)}°C`);
        $('#description').text(data.weather[0].description);
        $('#wind-speed').text(`${Utils.formatWindSpeed(data.wind?.speed || 0)}`);
        $('#humidity').text(`${data.main.humidity}%`);
        $('#pressure').text(`${Utils.formatPressure(data.main.pressure)}`);
        $('#visibility').text(Utils.formatVisibility(data.visibility || 0));
        $('#uv-index').text('N/A');
        $('#feels-like').text(`${Math.round(data.main.feels_like || data.main.temp)}°C`);
        
        const iconUrl = `https://openweathermap.org/img/wn/${data.weather[0].icon}@4x.png`;
        $('#weather-icon').attr('src', iconUrl);
        $('#weather-icon').attr('alt', `Weather icon showing ${data.weather[0].description}`);
        
        $('#current-weather-info').fadeIn();
        
        // Hide only advanced features that aren't implemented in fallback mode
        $('.radar-map-section, .rain-prediction-section, .severe-weather-section').hide();
        
        showSimpleToast('Weather loaded successfully! Daily and hourly forecasts available.', 'success');
    }
}

/**
 * Handle application errors
 */
window.addEventListener('error', function(event) {
    console.error('Application error:', event.error);
    
    if (!weatherApp || !weatherApp.isInitialized) {
        showFallbackInterface();
    }
});

/**
 * Handle unhandled promise rejections
 */
window.addEventListener('unhandledrejection', function(event) {
    console.error('Unhandled promise rejection:', event.reason);
    
    if (!weatherApp || !weatherApp.isInitialized) {
        showFallbackInterface();
    }
});

/**
 * Clean up on page unload
 */
window.addEventListener('beforeunload', function() {
    if (weatherApp) {
        weatherApp.destroy();
    }
});