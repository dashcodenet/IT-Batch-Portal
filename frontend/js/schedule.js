/**
 * Schedule.js - منطق صفحة الجدول الدراسي التفاعلي (SPA + Cache + Responsive)
 */
(function() {
    let cachedScheduleData = null;

    async function initSchedulePage() {
        const yearSelect = document.getElementById('schedule-year');
        const termSelect = document.getElementById('schedule-term');
        const container = document.getElementById('schedule-container');
        if (!yearSelect || !termSelect || !container) return;

        if (window.ErrorHandler) ErrorHandler.init();
        if (window.I18n && !I18n.isLoaded) await I18n.init();
        if (window.LangSwitcher) LangSwitcher.init();

        populateControls(yearSelect, termSelect);

        const params = new URLSearchParams(window.location.search);
        const paramYear = params.get('year');
        const savedYear = localStorage.getItem('itp_my_year');
        if (paramYear && /^year-[1-4]$/.test(paramYear)) yearSelect.value = paramYear;
        else if (savedYear && /^year-[1-4]$/.test(savedYear)) yearSelect.value = savedYear;

        if (yearSelect.dataset.bound !== 'true') {
            yearSelect.dataset.bound = 'true';
            yearSelect.addEventListener('change', loadSchedule);
            termSelect.addEventListener('change', loadSchedule);
        }

        await loadSchedule();
    }

    function populateControls(yearSelect, termSelect) {
        const currentY = yearSelect.value || 'year-1';
        const currentT = termSelect.value || 'term-1';
        const isAr = !window.I18n || I18n.currentLang === 'ar';

        yearSelect.innerHTML = '';
        for (let i = 1; i <= 4; i++) {
            const opt = document.createElement('option');
            opt.value = `year-${i}`;
            opt.textContent = isAr ? `السنة ${i}` : `Year ${i}`;
            yearSelect.appendChild(opt);
        }
        yearSelect.value = currentY;

        termSelect.innerHTML = '';
        for (let i = 1; i <= 2; i++) {
            const opt = document.createElement('option');
            opt.value = `term-${i}`;
            opt.textContent = isAr ? `الترم ${i}` : `Term ${i}`;
            termSelect.appendChild(opt);
        }
        termSelect.value = currentT;
    }

    async function loadSchedule() {
        const yearSelect = document.getElementById('schedule-year');
        const termSelect = document.getElementById('schedule-term');
        const container = document.getElementById('schedule-container');
        if (!yearSelect || !termSelect || !container) return;

        container.innerHTML = `<div class="skeleton" style="height:320px;width:100%;"></div>`;
        const data = await Api.getSchedule(yearSelect.value, termSelect.value);
        cachedScheduleData = data;
        renderSchedule(data);
    }

    function renderSchedule(data) {
        const container = document.getElementById('schedule-container');
        if (!container) return;
        const isAr = !window.I18n || I18n.currentLang === 'ar';

        if (!data || !data.days || data.days.length === 0) {
            container.innerHTML = `<div style="text-align:center;padding:50px 20px;background:var(--color-surface);border-radius:var(--radius-lg);border:1px solid var(--color-border);">
                <i data-lucide="calendar-x" style="width:56px;height:56px;color:var(--color-text-muted);margin-bottom:14px;"></i>
                <h3 style="color:var(--color-text);margin-bottom:6px;">${isAr ? 'الجدول غير متوفر' : 'Schedule Not Available'}</h3>
                <p style="color:var(--color-text-muted);">${isAr ? 'لم يتم رفع جدول لهذا الترم بعد.' : 'No schedule uploaded for this term yet.'}</p>
            </div>`;
            if (window.lucide) lucide.createIcons();
            return;
        }

        let html = `
            <div class="table-responsive">
                <table class="schedule-table">
                    <thead>
                        <tr>
                            <th style="width:140px;">${isAr ? 'اليوم' : 'Day'}</th>
                            <th>${isAr ? 'المحاضرات والمعامل' : 'Lectures & Labs'}</th>
                        </tr>
                    </thead>
                    <tbody>
        `;

        const dayKeys = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
        const todayKey = dayKeys[new Date().getDay()];

        data.days.forEach(day => {
            const isToday = String(day.id || '').toLowerCase() === todayKey;
            html += `<tr class="${isToday ? 'schedule-today-row' : ''}">`;
            html += `<td class="day-title">
                <span>${isAr ? day.nameAr : day.nameEn}</span>
                ${isToday ? `<span class="today-badge">${isAr ? 'اليوم' : 'Today'}</span>` : ''}
            </td>`;
            html += `<td>`;
            if (day.slots && day.slots.length > 0) {
                day.slots.forEach(slot => {
                    const typeClass = slot.type === 'lab' ? 'type-lab' : (slot.type === 'exam' ? 'type-exam' : 'type-lecture');
                    const typeText = slot.type === 'lab' ? (isAr ? 'معمل' : 'Lab') :
                        (slot.type === 'exam' ? (isAr ? 'اختبار' : 'Exam') : (isAr ? 'محاضرة' : 'Lecture'));

                    html += `
                        <div class="slot-item">
                            <div class="slot-time"><i data-lucide="clock" style="width:14px;height:14px;"></i> ${slot.time}</div>
                            <div class="slot-subject">${isAr ? slot.subjectAr : (slot.subjectEn || slot.subjectAr)}</div>
                            ${slot.room ? `<div class="slot-room"><i data-lucide="map-pin" style="width:14px;height:14px;"></i> ${slot.room}</div>` : ''}
                            <span class="slot-type ${typeClass}">${typeText}</span>
                        </div>
                    `;
                });
            }
            html += `</td></tr>`;
        });

        html += `</tbody></table></div>`;
        container.innerHTML = html;
        if (window.lucide) lucide.createIcons();
    }

    document.addEventListener('DOMContentLoaded', initSchedulePage);
    window.addEventListener('spaNavigate', initSchedulePage);
    window.addEventListener('languageChanged', () => {
        const yearSelect = document.getElementById('schedule-year');
        const termSelect = document.getElementById('schedule-term');
        if (!yearSelect || !termSelect) return;
        populateControls(yearSelect, termSelect);
        if (cachedScheduleData) renderSchedule(cachedScheduleData);
    });
})();
