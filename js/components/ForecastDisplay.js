/**
 * Forecast Display Component
 * Render hourly forecast data with weather icons and details
 */
class ForecastDisplay {
    constructor(containerId) {
        this.containerId = containerId;
        this.container = $(`#${containerId}`);
        this.currentHour = null;
        this.displayMode = 'hourly';
        this.forecastData = [];
        
        this.initializeComponent();
    }

    /**
     * Initialize the forecast display component
     */
    initializeComponent() {
        if (!this.container.length) {
            console.error(`Forecast display container #${this.containerId} not found`);
            return;
        }

        // Add scroll event listener for current hour highlighting
        this.container.on('scroll', Utils.throttle(() => {
            this.updateCurrentHourHighlight();
        }, 100));

        // Add touch/swipe support for mobile
        this.addTouchSupport();
    }

    /**
     * Render forecast data in the container
     * @param {string} containerId - Container element ID
     * @param {HourlyData[]} forecastData - Array of hourly forecast data
     */
    render(containerId, forecastData) {
        if (containerId) {
            this.containerId = containerId;
            this.container = $(`#${containerId}`);
        }

        if (!forecastData || !Array.isArray(forecastData)) {
            this.showError('No forecast data available');
            return;
        }

        this.forecastData = forecastData;
        this.container.empty();

        // Create forecast items
        const forecastItems = forecastData.map(hour => this.createHourlyItem(hour));
        
        // Add items to container
        this.container.append(forecastItems);

        // Highlight current hour
        this.highlightCurrentHour();

        // Add loading animation
        this.container.addClass('animate__animated animate__fadeIn');
    }

    /**
     * Create HTML element for hourly forecast item
     * @param {HourlyData} hourData - Hourly weather data
     * @returns {jQuery} - jQuery element for the hour
     */
    createHourlyItem(hourData) {
        const isCurrentHour = this.isCurrentHour(hourData.timestamp);
        const hourTime = moment(hourData.timestamp);
        
        const hourElement = $(`
            <div class="hourly-item ${isCurrentHour ? 'current-hour' : ''}" data-timestamp="${hourData.timestamp}">
                <div class="hour-time">
                    <span class="time">${hourTime.format('HH:mm')}</span>
                    <span class="day">${hourTime.format('ddd')}</span>
                </div>
                
                <div class="hour-weather">
                    <img src="${hourData.getIconUrl()}" 
                         alt="${Utils.getWeatherIconAlt(hourData.description)}" 
                         class="hour-icon"
                         loading="lazy">
                    <span class="hour-condition">${hourData.description}</span>
                </div>
                
                <div class="hour-temperature">
                    <span class="temp-main">${hourData.getFormattedTemperature()}</span>
                    <span class="temp-feels">Feels ${Utils.formatTemperature(hourData.feelsLike)}</span>
                </div>
                
                <div class="hour-details">
                    <div class="detail-row">
                        <i class="fas fa-tint" aria-hidden="true"></i>
                        <span>${Math.round(hourData.precipitationChance)}%</span>
                    </div>
                    <div class="detail-row">
                        <i class="fas fa-wind" aria-hidden="true"></i>
                        <span>${Utils.formatWindSpeed(hourData.windSpeed)}</span>
                    </div>
                    <div class="detail-row">
                        <i class="fas fa-eye" aria-hidden="true"></i>
                        <span>${Math.round(hourData.humidity)}%</span>
                    </div>
                </div>
                
                ${hourData.precipitationAmount > 0 ? `
                    <div class="precipitation-info">
                        <i class="fas fa-cloud-rain" aria-hidden="true"></i>
                        <span>${Math.round(hourData.precipitationAmount * 10) / 10}mm</span>
                    </div>
                ` : ''}
                
                ${hourData.isRainExpected() ? `
                    <div class="rain-indicator">
                        <i class="fas fa-umbrella" aria-hidden="true"></i>
                    </div>
                ` : ''}
            </div>
        `);

        // Add click handler for detailed view
        hourElement.on('click', () => {
            this.showHourDetails(hourData);
        });

        // Add hover effects
        hourElement.on('mouseenter', () => {
            this.showHourPreview(hourData, hourElement);
        }).on('mouseleave', () => {
            this.hideHourPreview();
        });

        return hourElement;
    }

    /**
     * Update hourly forecast data
     * @param {HourlyData[]} data - New forecast data
     */
    updateHourlyData(data) {
        this.render(this.containerId, data);
    }

    /**
     * Set display mode
     * @param {string} mode - Display mode ('hourly' or 'daily')
     */
    setDisplayMode(mode) {
        this.displayMode = mode;
        
        if (mode === 'daily') {
            this.container.addClass('daily-mode');
        } else {
            this.container.removeClass('daily-mode');
        }
    }

    /**
     * Scroll to specific hour
     * @param {number} hour - Hour to scroll to (0-23)
     */
    scrollToHour(hour) {
        const targetElement = this.container.find(`.hourly-item`).filter((index, element) => {
            const timestamp = parseInt($(element).data('timestamp'));
            const elementHour = moment(timestamp).hour();
            return elementHour === hour;
        }).first();

        if (targetElement.length) {
            this.container.animate({
                scrollLeft: targetElement.position().left + this.container.scrollLeft() - 20
            }, 500);
        }
    }

    /**
     * Highlight current hour
     */
    highlightCurrentHour() {
        const now = Date.now();
        
        this.container.find('.hourly-item').each((index, element) => {
            const $element = $(element);
            const timestamp = parseInt($element.data('timestamp'));
            
            if (this.isCurrentHour(timestamp)) {
                $element.addClass('current-hour');
                this.currentHour = $element;
                
                // Auto-scroll to current hour
                setTimeout(() => {
                    this.scrollToCurrentHour();
                }, 100);
            } else {
                $element.removeClass('current-hour');
            }
        });
    }

    /**
     * Scroll to current hour
     */
    scrollToCurrentHour() {
        if (this.currentHour && this.currentHour.length) {
            const scrollLeft = this.currentHour.position().left + this.container.scrollLeft() - 20;
            this.container.animate({ scrollLeft: scrollLeft }, 500);
        }
    }

    /**
     * Check if timestamp represents current hour
     * @param {number} timestamp - Timestamp to check
     * @returns {boolean} - True if timestamp is in current hour
     */
    isCurrentHour(timestamp) {
        const now = moment();
        const hourTime = moment(timestamp);
        return now.isSame(hourTime, 'hour');
    }

    /**
     * Update current hour highlight during scroll
     */
    updateCurrentHourHighlight() {
        // This could be enhanced to highlight the hour most visible in viewport
        // For now, we keep the time-based highlighting
    }

    /**
     * Show detailed information for a specific hour
     * @param {HourlyData} hourData - Hour data to show details for
     */
    showHourDetails(hourData) {
        const modal = this.createDetailsModal(hourData);
        $('body').append(modal);
        modal.fadeIn(300);
    }

    /**
     * Create details modal for hour
     * @param {HourlyData} hourData - Hour data
     * @returns {jQuery} - Modal element
     */
    createDetailsModal(hourData) {
        const hourTime = moment(hourData.timestamp);
        
        const modal = $(`
            <div class="hour-details-modal">
                <div class="modal-backdrop"></div>
                <div class="modal-content">
                    <div class="modal-header">
                        <h3>${hourTime.format('dddd, MMMM Do, HH:mm')}</h3>
                        <button class="modal-close" aria-label="Close details">&times;</button>
                    </div>
                    <div class="modal-body">
                        <div class="hour-summary">
                            <img src="${hourData.getIconUrl()}" alt="${Utils.getWeatherIconAlt(hourData.description)}" class="large-icon">
                            <div class="summary-text">
                                <h4>${hourData.getFormattedTemperature()}</h4>
                                <p>${hourData.description}</p>
                                <p class="feels-like">Feels like ${Utils.formatTemperature(hourData.feelsLike)}</p>
                            </div>
                        </div>
                        
                        <div class="detailed-info">
                            <div class="info-grid">
                                <div class="info-item">
                                    <i class="fas fa-tint" aria-hidden="true"></i>
                                    <span class="info-label">Precipitation</span>
                                    <span class="info-value">${Math.round(hourData.precipitationChance)}%</span>
                                </div>
                                <div class="info-item">
                                    <i class="fas fa-cloud-rain" aria-hidden="true"></i>
                                    <span class="info-label">Amount</span>
                                    <span class="info-value">${Math.round(hourData.precipitationAmount * 10) / 10}mm</span>
                                </div>
                                <div class="info-item">
                                    <i class="fas fa-wind" aria-hidden="true"></i>
                                    <span class="info-label">Wind</span>
                                    <span class="info-value">${Utils.formatWindSpeed(hourData.windSpeed)}</span>
                                </div>
                                <div class="info-item">
                                    <i class="fas fa-compass" aria-hidden="true"></i>
                                    <span class="info-label">Direction</span>
                                    <span class="info-value">${Math.round(hourData.windDirection)}°</span>
                                </div>
                                <div class="info-item">
                                    <i class="fas fa-eye" aria-hidden="true"></i>
                                    <span class="info-label">Humidity</span>
                                    <span class="info-value">${Math.round(hourData.humidity)}%</span>
                                </div>
                                <div class="info-item">
                                    <i class="fas fa-sun" aria-hidden="true"></i>
                                    <span class="info-label">UV Index</span>
                                    <span class="info-value">${Utils.formatUVIndex(hourData.uvIndex)}</span>
                                </div>
                            </div>
                        </div>
                        
                        ${hourData.isRainExpected() ? `
                            <div class="rain-warning">
                                <i class="fas fa-umbrella" aria-hidden="true"></i>
                                <span>Rain expected - consider bringing an umbrella</span>
                            </div>
                        ` : ''}
                    </div>
                </div>
            </div>
        `);

        // Add close handlers
        modal.find('.modal-close, .modal-backdrop').on('click', () => {
            modal.fadeOut(300, () => modal.remove());
        });

        // Close on escape key
        $(document).on('keydown.hourModal', (e) => {
            if (e.key === 'Escape') {
                modal.fadeOut(300, () => modal.remove());
                $(document).off('keydown.hourModal');
            }
        });

        return modal;
    }

    /**
     * Show hour preview on hover
     * @param {HourlyData} hourData - Hour data
     * @param {jQuery} element - Element being hovered
     */
    showHourPreview(hourData, element) {
        // Create and show tooltip with additional info
        const tooltip = $(`
            <div class="hour-tooltip">
                <div class="tooltip-content">
                    <strong>${moment(hourData.timestamp).format('HH:mm')}</strong><br>
                    ${hourData.description}<br>
                    <small>Click for details</small>
                </div>
            </div>
        `);

        $('body').append(tooltip);
        
        const rect = element[0].getBoundingClientRect();
        tooltip.css({
            top: rect.top - tooltip.outerHeight() - 10,
            left: rect.left + (rect.width / 2) - (tooltip.outerWidth() / 2)
        }).fadeIn(200);

        // Store tooltip reference for cleanup
        element.data('tooltip', tooltip);
    }

    /**
     * Hide hour preview tooltip
     */
    hideHourPreview() {
        $('.hour-tooltip').fadeOut(200, function() {
            $(this).remove();
        });
    }

    /**
     * Add touch/swipe support for mobile devices
     */
    addTouchSupport() {
        let startX = 0;
        let scrollLeft = 0;
        let isDown = false;

        this.container.on('touchstart mousedown', (e) => {
            isDown = true;
            startX = (e.type === 'touchstart' ? e.touches[0].pageX : e.pageX) - this.container.offset().left;
            scrollLeft = this.container.scrollLeft();
        });

        this.container.on('touchmove mousemove', (e) => {
            if (!isDown) return;
            e.preventDefault();
            const x = (e.type === 'touchmove' ? e.touches[0].pageX : e.pageX) - this.container.offset().left;
            const walk = (x - startX) * 2;
            this.container.scrollLeft(scrollLeft - walk);
        });

        this.container.on('touchend mouseup mouseleave', () => {
            isDown = false;
        });
    }

    /**
     * Show error message
     * @param {string} message - Error message to display
     */
    showError(message) {
        this.container.html(`
            <div class="forecast-error">
                <i class="fas fa-exclamation-triangle" aria-hidden="true"></i>
                <p>${message}</p>
                <button class="retry-btn" onclick="location.reload()">Retry</button>
            </div>
        `);
    }

    /**
     * Show loading state
     */
    showLoading() {
        this.container.html(`
            <div class="forecast-loading">
                <i class="fas fa-spinner fa-spin" aria-hidden="true"></i>
                <p>Loading forecast...</p>
            </div>
        `);
    }

    /**
     * Get forecast data for specific time range
     * @param {number} startTime - Start timestamp
     * @param {number} endTime - End timestamp
     * @returns {HourlyData[]} - Filtered forecast data
     */
    getForecastForTimeRange(startTime, endTime) {
        return this.forecastData.filter(hour => 
            hour.timestamp >= startTime && hour.timestamp <= endTime
        );
    }

    /**
     * Get next rain occurrence
     * @returns {HourlyData|null} - Next hour with rain or null
     */
    getNextRain() {
        return this.forecastData.find(hour => hour.isRainExpected()) || null;
    }

    /**
     * Destroy the component and clean up event listeners
     */
    destroy() {
        this.container.off();
        $(document).off('keydown.hourModal');
        $('.hour-tooltip').remove();
        $('.hour-details-modal').remove();
    }
}