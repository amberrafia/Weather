# Weather Features Application

A comprehensive weather application built with HTML, CSS, and JavaScript that provides real-time weather information, forecasts, and alerts.

## Features

### Core Features
- **Current Weather Display**: Shows current temperature, humidity, wind speed, pressure, visibility, UV index, and feels-like temperature
- **24-Hour Forecast**: Interactive hourly forecast with weather icons, precipitation chances, and detailed information
- **Weather Alerts**: Real-time monitoring and notifications for rain, storms, heatwaves, and severe weather
- **30-Minute Rain Prediction**: Intelligent rain prediction with confidence levels
- **Interactive Radar Map**: Weather radar overlay with precipitation, clouds, temperature, and wind layers
- **Severe Weather Warnings**: Comprehensive warning system with safety instructions
- **Location Services**: Automatic location detection and manual city search

### Technical Features
- **Modular Architecture**: Clean separation of concerns with services, components, and models
- **Responsive Design**: Mobile-first design that works on all devices
- **Accessibility**: WCAG 2.1 compliant with screen reader support and keyboard navigation
- **Caching System**: Intelligent data caching to minimize API calls and improve performance
- **Error Handling**: Comprehensive error handling with user-friendly messages
- **Offline Fallback**: Basic weather functionality when advanced features fail to load

## Project Structure

```
weather-app/
├── index.html              # Main HTML file
├── styles.css              # Main stylesheet
├── script.js               # Main application initialization
├── README.md               # This file
├── js/
│   ├── config.js           # Configuration and constants
│   ├── utils.js            # Utility functions
│   ├── models.js           # Data models and classes
│   ├── WeatherApp.js       # Main application class
│   ├── services/
│   │   ├── LocationService.js    # Location detection and management
│   │   ├── WeatherService.js     # Weather API integration
│   │   └── AlertManager.js       # Weather alert monitoring
│   └── components/
│       ├── ForecastDisplay.js    # Hourly forecast component
│       └── RadarMap.js           # Interactive radar map component
└── .kiro/
    └── specs/
        └── weather-features/
            ├── requirements.md   # Detailed requirements
            ├── design.md        # System design document
            └── tasks.md         # Implementation tasks
```

## Architecture

### Services Layer
- **LocationService**: Handles geolocation, city search, and coordinate validation
- **WeatherService**: Manages API communication, data fetching, and caching
- **AlertManager**: Monitors weather conditions and triggers notifications

### Components Layer
- **ForecastDisplay**: Renders hourly forecast with interactive features
- **RadarMap**: Displays interactive weather radar using Leaflet.js

### Data Models
- **WeatherData**: Complete weather information structure
- **CurrentWeather**: Current weather conditions
- **HourlyData**: Hourly forecast data points
- **WeatherAlert**: Alert and warning information
- **Location**: Geographic location data
- **RainPrediction**: Rain prediction results

## Configuration

The application uses OpenWeatherMap API for weather data. Key configuration options:

```javascript
CONFIG = {
    API: {
        OPENWEATHER: {
            KEY: 'your-api-key-here',
            BASE_URL: 'https://api.openweathermap.org/data/2.5'
        }
    },
    CACHE: {
        WEATHER_TIMEOUT: 10 * 60 * 1000,  // 10 minutes
        RADAR_TIMEOUT: 5 * 60 * 1000      // 5 minutes
    },
    ALERTS: {
        RAIN: { PROBABILITY_THRESHOLD: 30 },
        STORM: { WIND_SPEED_THRESHOLD: 50 },
        HEATWAVE: { TEMPERATURE_THRESHOLD: 35 }
    }
}
```

## Usage

### Basic Setup
1. Open `index.html` in a web browser
2. Allow location access when prompted (optional)
3. Or search for a city manually

### Features Usage
- **Search**: Enter city name and click search or press Enter
- **Location**: Click location button to use current GPS location
- **Forecast**: Scroll through hourly forecast, click items for details
- **Radar**: Use map controls to play animation and refresh data
- **Alerts**: Alerts appear automatically, click × to dismiss

## Browser Support

- Chrome 90+
- Firefox 88+
- Safari 14+
- Edge 90+

## Dependencies

### External Libraries
- jQuery 3.6.0 - DOM manipulation and AJAX
- Moment.js 2.29.4 - Date/time formatting
- Leaflet 1.9.4 - Interactive maps
- Font Awesome 6.0.0 - Icons
- Animate.css 4.1.1 - CSS animations

### APIs
- OpenWeatherMap API - Weather data
- Browser Geolocation API - Location detection
- Browser Notification API - Weather alerts

## Performance Considerations

- **Caching**: Weather data cached for 10 minutes, radar for 5 minutes
- **Rate Limiting**: API requests throttled to respect service limits
- **Lazy Loading**: Images and map tiles loaded on demand
- **Debouncing**: Search input debounced to prevent excessive API calls

## Accessibility Features

- Semantic HTML structure
- ARIA labels and descriptions
- Keyboard navigation support
- Screen reader compatibility
- High contrast mode support
- Reduced motion support
- Focus indicators

## Error Handling

The application includes comprehensive error handling:

- Network connectivity issues
- API service unavailability
- Invalid location data
- Browser compatibility problems
- Cache corruption
- Geolocation permission denial

## Development

### File Organization
- Keep services focused on single responsibilities
- Components should be reusable and self-contained
- Models provide data validation and formatting
- Utils contain pure functions without side effects

### Code Style
- Use ES6+ features where supported
- Follow consistent naming conventions
- Include JSDoc comments for functions
- Handle errors gracefully with user feedback

### Testing
The application includes fallback functionality to ensure basic weather display works even if advanced features fail.

## License

This project is part of the Weather Features specification implementation.

## API Key Note

The current API key is for demonstration purposes. In production:
1. Use environment variables for API keys
2. Implement server-side proxy for API calls
3. Add rate limiting and usage monitoring
4. Consider premium API tiers for production use