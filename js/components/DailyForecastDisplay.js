/**
 * Daily Forecast Display Component
 * Render 7-day daily forecast data with weather icons and details
 */
class DailyForecastDisplay {
    constructor(containerId) {
        this.containerId = containerId;
        this.container = $(`#${containerId}`);
        this.dailyData = [];
        
        this.initializeComponent();
    }

    /**
     * Initialize the daily forecast display component
     */
    initializeComponent() {
        if (!this.container.length) {
            console.error(`Daily forecast display container #${this.containerId} not found`);
            return;
        }

        // Add touch/swipe support for mobile
        this.addTouchSupport();
    }

    /**
     * Render daily forecast data in the container
     * @param {string} containerId - Container element ID
     * @param {DailyData[]} dailyData - Array of daily forecast data
     */
    render(containerId, dailyData) {
        if (containerId) {
            this.containerId = containerId;
            this.container = $(`#${containerId}`);
        }

        if (!dailyData || !Array.isArray(dailyData)) {
            this.showError('No daily forecast data available');
            return;
        }

        this.dailyData = dailyData;
        this.container.empty();

        // Create daily forecast items
        const dailyItems = dailyData.map(day => this.createDailyItem(day));
        
        // Add items to container
        this.container.append(dailyItems);

        // Highlight current day
        this.highlightCurrentDay();

        // Add loading animation
        this.container.addClass('animate__animated animate__fadeIn');
    }

    /**
     * Create HTML element for daily forecast item
     * @param {DailyData} dayData - Daily weather data
     * @returns {jQuery} - jQuery element for the day
     */
    createDailyItem(dayData) {
        const isCurrentDay = this.isCurrentDay(dayData.date);
        
        const dayElement = $(`
            <div class="daily-item ${isCurrentDay ? 'current-day' : ''}" data-date="${dayData.date}">
                <div class="daily-day">
                    <span class="day-name">${dayData.getFormattedDayName()}</span>
                    <span class="day-date">${dayData.getFormattedDate()}</span>
                </div>
                
                <div class="daily-weather">
                    <img src="${dayData.getIconUrl()}" 
                         alt="${Utils.getWeatherIconAlt(dayData.description)}" 
                         class="daily-icon"
                         loading="lazy">
                    <span class="daily-condition">${dayData.description}</span>
                </div>
                
                <div class="daily-temperature">
                    <span class="temp-high">${dayData.getFormattedHighTemp()}</span>
                    <span class="temp-low">${dayData.getFormattedLowTemp()}</span>
                </div>
                
                <div class="daily-details">
                    <div class="daily-detail">
                        <i class="fas fa-tint" aria-hidden="true"></i>
                        <span class="detail-label-small">Rain</span>
                        <span class="detail-value-small precipitation-chance ${dayData.getPrecipitationClass()}">
                            ${Math.round(dayData.precipitationChance)}%
                        </span>
                    </div>
                    <div class="daily-detail">
                        <i class="fas fa-wind" aria-hidden="true"></i>
                        <span class="detail-label-small">Wind</span>
                        <span class="detail-value-small">${Utils.formatWindSpeed(dayData.windSpeed)}</span>
                    </div>
                    <div class="daily-detail">
                        <i class="fas fa-eye" aria-hidden="true"></i>
                        <span class="detail-label-small">Humidity</span>
                        <span class="detail-value-small">${Math.round(dayData.humidity)}%</span>
                    </div>
                    <div class="daily-detail">
                        <i class="fas fa-sun" aria-hidden="true"></i>
                        <span class="detail-label-small">UV</span>
                        <span class="detail-value-small">${Math.round(dayData.uvIndex)}</span>
                    </div>
                </div>
            </div>
        `);

        // Add click handler for detailed view
        dayElement.on('click', () => {
            this.showDayDetails(dayData);
        });

        // Add hover effects
        dayElement.on('mouseenter', () => {
            this.showDayPreview(dayData, dayElement);
        }).on('mouseleave', () => {
            this.hideDayPreview();
        });

        return dayElement;
    }

    /**
     * Update daily forecast data
     * @param {DailyData[]} data - New daily forecast data
     */
    updateDailyData(data) {
        this.render(this.containerId, data);
    }

    /**
     * Check if date represents current day
     * @param {number} date - Date timestamp to check
     * @returns {boolean} - True if date is current day
     */
    isCurrentDay(date) {
        const today = moment();
        const dayTime = moment(date);
        return today.isSame(dayTime, 'day');
    }

    /**
     * Highlight current day
     */
    highlightCurrentDay() {
        const today = Date.now();
        
        this.container.find('.daily-item').each((index, element) => {
            const $element = $(element);
            const date = parseInt($element.data('date'));
            
            if (this.isCurrentDay(date)) {
                $element.addClass('current-day');
            } else {
                $element.removeClass('current-day');
            }
        });
    }

    /**
     * Show detailed information for a specific day
     * @param {DailyData} dayData - Day data to show details for
     */
    showDayDetails(dayData) {
        const modal = this.createDetailsModal(dayData);
        $('body').append(modal);
        modal.fadeIn(300);
    }

    /**
     * Create details modal for day
     * @param {DailyData} dayData - Day data
     * @returns {jQuery} - Modal element
     */
    createDetailsModal(dayData) {
        const dayTime = moment(dayData.date);
        
        const modal = $(`
            <div class="day-details-modal">
                <div class="modal-backdrop"></div>
                <div class="modal-content">
                    <div class="modal-header">
                        <h3>${dayTime.format('dddd, MMMM Do')}</h3>
                        <button class="modal-close" aria-label="Close details">&times;</button>
                    </div>
                    <div class="modal-body">
                        <div class="day-summary">
                            <img src="${dayData.getIconUrl()}" alt="${Utils.getWeatherIconAlt(dayData.description)}" class="large-icon">
                            <div class="summary-text">
                                <h4>${dayData.getFormattedHighTemp()} / ${dayData.getFormattedLowTemp()}</h4>
                                <p>${dayData.description}</p>
                            </div>
                        </div>
                        
                        <div class="detailed-info">
                            <div class="info-grid">
                                <div class="info-item">
                                    <i class="fas fa-tint" aria-hidden="true"></i>
                                    <span class="info-label">Precipitation</span>
                                    <span class="info-value">${Math.round(dayData.precipitationChance)}%</span>
                                </div>
                                <div class="info-item">
                                    <i class="fas fa-cloud-rain" aria-hidden="true"></i>
                                    <span class="info-label">Amount</span>
                                    <span class="info-value">${Math.round(dayData.precipitationAmount * 10) / 10}mm</span>
                                </div>
                                <div class="info-item">
                                    <i class="fas fa-wind" aria-hidden="true"></i>
                                    <span class="info-label">Wind</span>
                                    <span class="info-value">${Utils.formatWindSpeed(dayData.windSpeed)}</span>
                                </div>
                                <div class="info-item">
                                    <i class="fas fa-compass" aria-hidden="true"></i>
                                    <span class="info-label">Direction</span>
                                    <span class="info-value">${Math.round(dayData.windDirection)}°</span>
                                </div>
                                <div class="info-item">
                                    <i class="fas fa-eye" aria-hidden="true"></i>
                                    <span class="info-label">Humidity</span>
                                    <span class="info-value">${Math.round(dayData.humidity)}%</span>
                                </div>
                                <div class="info-item">
                                    <i class="fas fa-sun" aria-hidden="true"></i>
                                    <span class="info-label">UV Index</span>
                                    <span class="info-value">${Utils.formatUVIndex(dayData.uvIndex)}</span>
                                </div>
                                <div class="info-item">
                                    <i class="fas fa-sunrise" aria-hidden="true"></i>
                                    <span class="info-label">Sunrise</span>
                                    <span class="info-value">${dayData.getFormattedSunrise()}</span>
                                </div>
                                <div class="info-item">
                                    <i class="fas fa-sunset" aria-hidden="true"></i>
                                    <span class="info-label">Sunset</span>
                                    <span class="info-value">${dayData.getFormattedSunset()}</span>
                                </div>
                            </div>
                        </div>
                        
                        ${dayData.isRainExpected() ? `
                            <div class="rain-warning">
                                <i class="fas fa-umbrella" aria-hidden="true"></i>
                                <span>Rain expected - plan accordingly</span>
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
        $(document).on('keydown.dayModal', (e) => {
            if (e.key === 'Escape') {
                modal.fadeOut(300, () => modal.remove());
                $(document).off('keydown.dayModal');
            }
        });

        return modal;
    }

    /**
     * Show day preview on hover
     * @param {DailyData} dayData - Day data
     * @param {jQuery} element - Element being hovered
     */
    showDayPreview(dayData, element) {
        // Create and show tooltip with additional info
        const tooltip = $(`
            <div class="day-tooltip">
                <div class="tooltip-content">
                    <strong>${dayData.getFormattedDayName()}</strong><br>
                    ${dayData.description}<br>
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
     * Hide day preview tooltip
     */
    hideDayPreview() {
        $('.day-tooltip').fadeOut(200, function() {
            $(this).remove();
        });
    }

    /**
     * Add touch/swipe support for mobile devices
     */
    addTouchSupport() {
        let startY = 0;
        let scrollTop = 0;
        let isDown = false;

        this.container.on('touchstart mousedown', (e) => {
            isDown = true;
            startY = (e.type === 'touchstart' ? e.touches[0].pageY : e.pageY) - this.container.offset().top;
            scrollTop = this.container.scrollTop();
        });

        this.container.on('touchmove mousemove', (e) => {
            if (!isDown) return;
            e.preventDefault();
            const y = (e.type === 'touchmove' ? e.touches[0].pageY : e.pageY) - this.container.offset().top;
            const walk = (y - startY) * 2;
            this.container.scrollTop(scrollTop - walk);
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
                <p>Loading daily forecast...</p>
            </div>
        `);
    }

    /**
     * Get daily forecast data for specific date range
     * @param {number} startDate - Start date timestamp
     * @param {number} endDate - End date timestamp
     * @returns {DailyData[]} - Filtered daily forecast data
     */
    getDailyForecastForDateRange(startDate, endDate) {
        return this.dailyData.filter(day => 
            day.date >= startDate && day.date <= endDate
        );
    }

    /**
     * Get next rainy day
     * @returns {DailyData|null} - Next day with rain or null
     */
    getNextRainyDay() {
        return this.dailyData.find(day => day.isRainExpected()) || null;
    }

    /**
     * Destroy the component and clean up event listeners
     */
    destroy() {
        this.container.off();
        $(document).off('keydown.dayModal');
        $('.day-tooltip').remove();
        $('.day-details-modal').remove();
    }
}