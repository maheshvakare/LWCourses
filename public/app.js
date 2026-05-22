/* ==========================================================================
   LearnWorlds Developer Explorer Frontend Application Logic
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  
  // ==========================================================================
  // Application State Management
  // ==========================================================================
  const state = {
    isMockMode: true,
    schoolDomain: '',
    clientId: '',
    accessToken: '',
    courses: [],
    activeCourse: null,
    filters: {
      search: '',
      category: 'all',
      sortBy: 'rating' // rating, students, price, newest
    }
  };

  // ==========================================================================
  // DOM Elements Selector References
  // ==========================================================================
  const elements = {
    // Navigation / Setup
    themeToggleBtn: document.getElementById('themeToggleBtn'),
    connectionStatus: document.getElementById('connectionStatus'),
    openSettingsBtn: document.getElementById('openSettingsBtn'),
    settingsModal: document.getElementById('settingsModal'),
    closeSettingsBtn: document.getElementById('closeSettingsBtn'),
    credentialsForm: document.getElementById('credentialsForm'),
    saveCredentialsBtn: document.getElementById('saveCredentialsBtn'),
    schoolDomainInput: document.getElementById('schoolDomainInput'),
    clientIdInput: document.getElementById('clientIdInput'),
    clientSecretInput: document.getElementById('clientSecretInput'),
    useMockBtn: document.getElementById('useMockBtn'),
    
    // Sidebar Controls
    searchInput: document.getElementById('searchInput'),
    categoryFilter: document.getElementById('categoryFilter'),
    sortPills: document.querySelectorAll('.sort-pill'),
    
    // Stats Banner Widgets
    statTotalCourses: document.getElementById('statTotalCourses'),
    statCourseIDs: document.getElementById('statCourseIDs'),
    statAPIRequests: document.getElementById('statAPIRequests'),
    coursesCount: document.getElementById('coursesCount'),
    
    // Grid View States
    loadingState: document.getElementById('loadingState'),
    errorState: document.getElementById('errorState'),
    errorMessage: document.getElementById('errorMessage'),
    errorRetryBtn: document.getElementById('errorRetryBtn'),
    emptyState: document.getElementById('emptyState'),
    courseGrid: document.getElementById('courseGrid'),
    
    // Drawer Syllabus Panel
    courseDrawer: document.getElementById('courseDrawer'),
    closeDrawerBtn: document.getElementById('closeDrawerBtn'),
    drawerCoverImage: document.getElementById('drawerCoverImage'),
    drawerCategory: document.getElementById('drawerCategory'),
    drawerTitle: document.getElementById('drawerTitle'),
    drawerCourseID: document.getElementById('drawerCourseID'),
    copyIDBtn: document.getElementById('copyIDBtn'),
    drawerRating: document.getElementById('drawerRating'),
    drawerStudents: document.getElementById('drawerStudents'),
    drawerDuration: document.getElementById('drawerDuration'),
    drawerDifficulty: document.getElementById('drawerDifficulty'),
    drawerSummary: document.getElementById('drawerSummary'),
    drawerDescription: document.getElementById('drawerDescription'),
    drawerCurriculumStats: document.getElementById('drawerCurriculumStats'),
    drawerCurriculum: document.getElementById('drawerCurriculum'),
    drawerInstructor: document.getElementById('drawerInstructor'),
    drawerPrice: document.getElementById('drawerPrice'),
    drawerDiscountPrice: document.getElementById('drawerDiscountPrice'),
    drawerActionBtn: document.getElementById('drawerActionBtn'),
    
    // Toast Alert
    toast: document.getElementById('toast'),
    toastMsg: document.getElementById('toastMsg')
  };

  // ==========================================================================
  // Theme Controls (Dark/Light Toggler)
  // ==========================================================================
  function initTheme() {
    const savedTheme = localStorage.getItem('theme') || 'theme-dark';
    document.body.className = savedTheme;
    updateThemeIcon(savedTheme);
  }

  function toggleTheme() {
    const currentTheme = document.body.className;
    const newTheme = currentTheme === 'theme-dark' ? 'theme-light' : 'theme-dark';
    document.body.className = newTheme;
    localStorage.setItem('theme', newTheme);
    updateThemeIcon(newTheme);
  }

  function updateThemeIcon(theme) {
    const icon = elements.themeToggleBtn.querySelector('i');
    if (theme === 'theme-dark') {
      icon.className = 'fa-solid fa-sun';
      elements.themeToggleBtn.title = 'Switch to Light Mode';
    } else {
      icon.className = 'fa-solid fa-moon';
      elements.themeToggleBtn.title = 'Switch to Dark Mode';
    }
  }

  // ==========================================================================
  // Credentials Setup & Modals
  // ==========================================================================
  function openSettings() {
    elements.settingsModal.classList.remove('hidden');
    setTimeout(() => elements.settingsModal.classList.add('show'), 10);
  }

  function closeSettings() {
    elements.settingsModal.classList.remove('show');
    setTimeout(() => elements.settingsModal.classList.add('hidden'), 300);
  }

  // Initialize cached credentials from sessionStorage
  function initCredentials() {
    const cached = sessionStorage.getItem('lw_credentials');
    if (cached) {
      const creds = JSON.parse(cached);
      state.isMockMode = false;
      state.schoolDomain = creds.school_domain;
      state.clientId = creds.client_id;
      state.accessToken = creds.access_token;
      
      elements.schoolDomainInput.value = creds.school_domain;
      elements.clientIdInput.value = creds.client_id;
      
      updateConnectionUI(true);
      fetchCourses();
    } else {
      // Default to Mock/Demo data on load
      state.isMockMode = true;
      updateConnectionUI(false);
      fetchCourses();
    }
  }

  function updateConnectionUI(isConnected) {
    const statusPill = elements.connectionStatus;
    const indicatorText = statusPill.querySelector('.status-text');
    const gatewayLabel = elements.statAPIRequests;

    if (isConnected) {
      statusPill.className = 'connection-pill connected';
      indicatorText.textContent = `Connected: ${state.schoolDomain}`;
      gatewayLabel.textContent = 'ONLINE (Live)';
      gatewayLabel.style.color = 'var(--clr-success)';
    } else {
      statusPill.className = 'connection-pill mock-mode';
      indicatorText.textContent = 'Demo Mode (Mock Data)';
      gatewayLabel.textContent = 'DEMO GATEWAY';
      gatewayLabel.style.color = 'var(--clr-accent-secondary)';
    }
  }

  function productTypeLabel(productType) {
    return productType === 'learning_program' ? 'Learning Program' : 'Course';
  }

  function formatProductIdDisplay(id) {
    if (!id || id === '—') return '—';
    const raw = String(id).replace(/\s/g, '');
    if (/^[a-f0-9]{24}$/i.test(raw)) {
      return `${raw.slice(0, 6)} ${raw.slice(6, 12)} ${raw.slice(12, 18)} ${raw.slice(18, 24)}`;
    }
    return raw;
  }

  async function copyProductId(id, label = 'Product ID') {
    const raw = String(id || '').replace(/\s/g, '');
    if (!raw || raw === '—') return;
    try {
      await navigator.clipboard.writeText(raw);
      showToast(`${label} copied to clipboard!`);
    } catch (err) {
      console.error('Failed to copy ID:', err);
      showToast('Could not copy — try selecting the ID manually.', 'error');
    }
  }

  // ==========================================================================
  // Async API Calls - Fetch courses and syllabus
  // ==========================================================================
  
  // Set up auth headers dynamically
  function getAPIHeaders() {
    if (state.isMockMode) {
      return { 'x-mock-mode': 'true' };
    }
    return {
      'x-mock-mode': 'false',
      'x-access-token': state.accessToken,
      'x-client-id': state.clientId,
      'x-school-domain': state.schoolDomain
    };
  }

  async function fetchCourses() {
    showState('loading');
    
    try {
      const response = await fetch('/api/courses', {
        headers: getAPIHeaders()
      });
      
      const data = await response.json();
      
      if (response.ok && data.success) {
        state.courses = Array.isArray(data.courses) ? data.courses : [];
        updateDashboardStats();
        renderCourseGrid();
        if (!state.isMockMode && data.missing_product_ids > 0) {
          showToast(`${data.missing_product_ids} product(s) still missing Product ID after detail lookup.`, 'error');
        }
      } else {
        throw new Error(data.error || 'Failed to fetch school courses.');
      }
    } catch (err) {
      console.error(err);
      elements.errorMessage.textContent = err.message || 'Server connection failed.';
      showState('error');
    }
  }

  async function fetchCourseDetails(courseId) {
    // Show spinner in curriculum drawer
    elements.drawerCurriculum.innerHTML = '<div class="spinner" style="margin: 30px auto; width: 30px; height: 30px;"></div>';
    elements.drawerCurriculumStats.textContent = 'Loading curriculum...';
    
    try {
      const response = await fetch(`/api/courses/${courseId}`, {
        headers: getAPIHeaders()
      });
      
      const data = await response.json();
      
      if (response.ok && data.success) {
        state.activeCourse = data.course;
        populateDrawerDetails(data.course);
      } else {
        throw new Error(data.error || 'Failed to fetch course details.');
      }
    } catch (err) {
      console.error(err);
      showToast(`Error: ${err.message}`, 'error');
      elements.drawerCurriculum.innerHTML = `<div class="curriculum-empty" style="border-color: var(--clr-danger); color: var(--clr-danger);"><i class="fa-solid fa-triangle-exclamation"></i> Error loading curriculum.</div>`;
      elements.drawerCurriculumStats.textContent = 'Unavailable';
    }
  }

  // Toggle visible containers in dashboard
  function showState(view) {
    elements.loadingState.classList.add('hidden');
    elements.errorState.classList.add('hidden');
    elements.emptyState.classList.add('hidden');
    elements.courseGrid.classList.add('hidden');

    if (view === 'loading') elements.loadingState.classList.remove('hidden');
    else if (view === 'error') elements.errorState.classList.remove('hidden');
    else if (view === 'empty') elements.emptyState.classList.remove('hidden');
    else if (view === 'grid') elements.courseGrid.classList.remove('hidden');
  }

  // Update top count metrics
  function updateDashboardStats() {
    elements.statTotalCourses.textContent = state.courses.length;
    elements.statCourseIDs.textContent = state.courses.filter(c => c.id).length;
    elements.coursesCount.textContent = `${state.courses.length} Courses`;
  }

  // ==========================================================================
  // Render Dynamic Cards Grid
  // ==========================================================================
  function renderCourseGrid() {
    elements.courseGrid.innerHTML = '';
    
    // 1. Apply Search and Category Filters
    let filtered = state.courses.filter(course => {
      const title = (course.title || '').toLowerCase();
      const id = (course.id || '').toLowerCase();
      const search = state.filters.search.toLowerCase();
      const matchesSearch = 
        title.includes(search) || 
        id.includes(search) ||
        (course.description && course.description.toLowerCase().includes(search));
        
      const matchesCategory = 
        state.filters.category === 'all' || 
        course.category === state.filters.category;
        
      return matchesSearch && matchesCategory;
    });

    // 2. Apply Sort Ordering
    filtered.sort((a, b) => {
      if (state.filters.sortBy === 'rating') {
        return (b.rating || 0) - (a.rating || 0);
      } else if (state.filters.sortBy === 'students') {
        return (b.students_count || 0) - (a.students_count || 0);
      } else if (state.filters.sortBy === 'price') {
        return (a.price || 0) - (b.price || 0);
      } else if (state.filters.sortBy === 'newest') {
        return new Date(b.created_at) - new Date(a.created_at);
      }
      return 0;
    });

    // Handle Empty Case
    if (filtered.length === 0) {
      showState('empty');
      return;
    }

    // 3. Render Cards
    filtered.forEach(course => {
      const card = document.createElement('div');
      card.className = 'course-card';
      card.dataset.id = course.id;
      
      const rating = Number(course.rating) || 0;
      const students = Number(course.students_count) || 0;
      const price = Number(course.price) || 0;
      const discountPrice = course.discount_price != null ? Number(course.discount_price) : null;

      const priceText = discountPrice != null
        ? `$${discountPrice.toFixed(2)} <span class="discount-price">$${price.toFixed(2)}</span>`
        : price === 0 ? 'Free' : `$${price.toFixed(2)}`;

      const typeLabel = productTypeLabel(course.product_type);
      const typeClass = course.product_type === 'learning_program' ? 'card-badge program' : 'card-badge';
      const productId = course.id || course.product_id || '';
      const productIdDisplay = formatProductIdDisplay(productId || '—');

      card.innerHTML = `
        <div class="card-image-wrapper">
          <img src="${course.cover_image}" alt="${course.title}" loading="lazy">
          <span class="${typeClass}">${typeLabel}</span>
        </div>
        <div class="card-body">
          <h3 class="card-title">${course.title}</h3>
          <p class="card-desc">${course.summary || course.description || 'No description available.'}</p>
          
          <button type="button" class="card-id-banner card-id-copy" data-product-id="${productId}" title="Click to copy Product ID" ${productId ? '' : 'disabled'}>
            <span class="lbl">Product ID</span>
            <code>${productIdDisplay}</code>
            <i class="fa-solid fa-copy card-id-copy-icon" aria-hidden="true"></i>
          </button>
          ${course.slug && course.slug !== (course.id || '') ? `<div class="card-slug-hint">Public slug: <code>${course.slug}</code></div>` : ''}

          <div class="card-meta-row">
            <div class="card-meta-item">
              <i class="fa-solid fa-star text-gold"></i>
              <span><strong>${rating.toFixed(1)}</strong></span>
            </div>
            <div class="card-meta-item">
              <i class="fa-solid fa-users"></i>
              <span>${students.toLocaleString()} students</span>
            </div>
          </div>
          <div class="card-price-row">
            <div class="card-price">${priceText}</div>
            <button class="card-btn" title="View Detailed Syllabus"><i class="fa-solid fa-arrow-right"></i></button>
          </div>
        </div>
      `;

      card.addEventListener('click', (e) => {
        if (e.target.closest('.card-id-copy')) return;
        openDrawer(course.id);
      });

      const copyBtn = card.querySelector('.card-id-copy');
      if (copyBtn && productId) {
        copyBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          copyProductId(productId);
        });
      }

      elements.courseGrid.appendChild(card);
    });
    
    showState('grid');
  }

  // ==========================================================================
  // Syllabus Slide Drawer Controls
  // ==========================================================================
  function openDrawer(courseId) {
    elements.courseDrawer.classList.remove('hidden');
    setTimeout(() => elements.courseDrawer.classList.add('show'), 10);
    fetchCourseDetails(courseId);
  }

  function closeDrawer() {
    elements.courseDrawer.classList.remove('show');
    setTimeout(() => elements.courseDrawer.classList.add('hidden'), 300);
  }

  function populateDrawerDetails(course) {
    elements.drawerCoverImage.style.backgroundImage = `url(${course.cover_image})`;
    elements.drawerCategory.textContent = `${productTypeLabel(course.product_type)} · ${course.category || 'General'}`;
    elements.drawerTitle.textContent = course.title;
    const drawerProductId = course.id || course.product_id || '';
    elements.drawerCourseID.textContent = formatProductIdDisplay(drawerProductId || '—');
    elements.drawerCourseID.dataset.rawId = drawerProductId;
    elements.drawerCourseID.title = drawerProductId ? 'Click to copy Product ID' : '';
    elements.drawerRating.textContent = (Number(course.rating) || 0).toFixed(1);
    elements.drawerStudents.textContent = (Number(course.students_count) || 0).toLocaleString();
    elements.drawerDuration.textContent = course.duration || 'N/A';
    elements.drawerDifficulty.textContent = course.difficulty || 'All Levels';
    
    elements.drawerSummary.textContent = course.summary || '';
    elements.drawerDescription.textContent = course.description || '';
    elements.drawerInstructor.textContent = course.author || 'Academy Instructor';

    // Pricing Layout
    if (course.discount_price) {
      elements.drawerPrice.textContent = `$${course.discount_price.toFixed(2)}`;
      elements.drawerDiscountPrice.textContent = `$${course.price.toFixed(2)}`;
      elements.drawerDiscountPrice.style.display = 'inline-block';
    } else {
      elements.drawerPrice.textContent = course.price === 0 ? 'Free' : `$${course.price.toFixed(2)}`;
      elements.drawerDiscountPrice.style.display = 'none';
    }

    // Set action button URL
    elements.drawerActionBtn.onclick = () => {
      const domain = state.isMockMode ? 'yourschool.mylearnworlds.com' : state.schoolDomain;
      window.open(`https://${domain}/course/${course.id}`, '_blank');
    };

    // Render Curriculum
    renderCurriculumSyllabus(course.sections);
  }

  function renderCurriculumSyllabus(sections) {
    elements.drawerCurriculum.innerHTML = '';
    
    if (!sections || sections.length === 0) {
      elements.drawerCurriculum.innerHTML = `
        <div class="curriculum-empty">
          <i class="fa-solid fa-graduation-cap"></i> No syllabus structure uploaded for this course yet.
        </div>
      `;
      elements.drawerCurriculumStats.textContent = 'No modules configured';
      return;
    }

    let totalLessons = 0;
    sections.forEach((section, sIdx) => {
      totalLessons += section.lessons ? section.lessons.length : 0;
      
      const sectionNode = document.createElement('div');
      sectionNode.className = 'curriculum-module';
      
      const lessonsHtml = section.lessons && section.lessons.length > 0 
        ? section.lessons.map(l => `
            <div class="lesson-item">
              <i class="fa-regular fa-circle-play"></i>
              <span>${l}</span>
            </div>
          `).join('')
        : `<div class="lesson-item" style="color: var(--clr-text-muted);">No lessons configured for this section yet.</div>`;

      sectionNode.innerHTML = `
        <div class="module-header">
          <div class="module-title-row">
            <i class="fa-solid fa-folder-open"></i>
            <h4>Module ${sIdx + 1}: ${section.title}</h4>
          </div>
          <i class="fa-solid fa-chevron-down module-chevron"></i>
        </div>
        <div class="module-lessons">
          ${lessonsHtml}
        </div>
      `;

      // Module fold-out toggle logic
      const header = sectionNode.querySelector('.module-header');
      header.addEventListener('click', () => {
        const isOpen = sectionNode.classList.toggle('open');
        const lessonsContainer = sectionNode.querySelector('.module-lessons');
        if (isOpen) {
          lessonsContainer.style.maxHeight = lessonsContainer.scrollHeight + 'px';
        } else {
          lessonsContainer.style.maxHeight = '0px';
        }
      });

      elements.drawerCurriculum.appendChild(sectionNode);
    });

    elements.drawerCurriculumStats.textContent = `${sections.length} modules · ${totalLessons} lessons`;
  }

  // ==========================================================================
  // Feedback Toast Indicator
  // ==========================================================================
  function showToast(msg, type = 'success') {
    elements.toastMsg.textContent = msg;
    const icon = elements.toast.querySelector('i');
    
    if (type === 'success') {
      elements.toast.style.borderColor = 'var(--clr-accent-primary)';
      icon.className = 'fa-solid fa-circle-check';
      icon.style.color = 'var(--clr-accent-primary)';
    } else {
      elements.toast.style.borderColor = 'var(--clr-danger)';
      icon.className = 'fa-solid fa-circle-exclamation';
      icon.style.color = 'var(--clr-danger)';
    }

    elements.toast.classList.remove('hidden');
    setTimeout(() => elements.toast.classList.add('show'), 10);

    setTimeout(() => {
      elements.toast.classList.remove('show');
      setTimeout(() => elements.toast.classList.add('hidden'), 300);
    }, 2500);
  }

  // ==========================================================================
  // Event Listeners Mapping
  // ==========================================================================
  
  // Theme Toggle Button
  elements.themeToggleBtn.addEventListener('click', toggleTheme);

  // Settings Panel triggers
  elements.openSettingsBtn.addEventListener('click', openSettings);
  elements.closeSettingsBtn.addEventListener('click', closeSettings);
  
  // Settings Overlay dismiss
  elements.settingsModal.addEventListener('click', (e) => {
    if (e.target === elements.settingsModal) closeSettings();
  });

  // Drawer overlay dismiss
  elements.courseDrawer.addEventListener('click', (e) => {
    if (e.target === elements.courseDrawer) closeDrawer();
  });
  elements.closeDrawerBtn.addEventListener('click', closeDrawer);

  // Form submission connection controller
  elements.credentialsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const domain = elements.schoolDomainInput.value.trim();
    const clientId = elements.clientIdInput.value.trim();
    const clientSecret = elements.clientSecretInput.value.trim();

    // Disable buttons and show loading feedback inside settings modal
    const saveBtn = elements.saveCredentialsBtn;
    const origHtml = saveBtn.innerHTML;
    saveBtn.disabled = true;
    saveBtn.innerHTML = '<i class="fa-solid fa-circle-notch fa-spin"></i> Authenticating...';

    try {
      const response = await fetch('/api/connect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          school_domain: domain,
          client_id: clientId,
          client_secret: clientSecret
        })
      });

      const data = await response.json();

      if (response.ok && data.success) {
        // Authenticated successfully! Keep token in state
        state.isMockMode = false;
        state.schoolDomain = data.school_domain;
        state.clientId = data.client_id;
        state.accessToken = data.access_token;

        // Store credentials in sessionStorage for hot-reloads
        sessionStorage.setItem('lw_credentials', JSON.stringify({
          school_domain: data.school_domain,
          client_id: data.client_id,
          access_token: data.access_token
        }));

        updateConnectionUI(true);
        closeSettings();
        showToast('Successfully authenticated to LearnWorlds live API!');
        fetchCourses();
      } else {
        throw new Error(data.error || 'OAuth token exchange failed. Check credentials.');
      }
    } catch (err) {
      console.error(err);
      showToast(err.message, 'error');
    } finally {
      saveBtn.disabled = false;
      saveBtn.innerHTML = origHtml;
    }
  });

  // Mock Button in Settings
  elements.useMockBtn.addEventListener('click', () => {
    state.isMockMode = true;
    sessionStorage.removeItem('lw_credentials');
    updateConnectionUI(false);
    closeSettings();
    showToast('Switched to Demo Mode with loaded mock data.');
    fetchCourses();
  });

  // Retry Button on error
  elements.errorRetryBtn.addEventListener('click', openSettings);

  // Search input typing listener
  elements.searchInput.addEventListener('input', (e) => {
    state.filters.search = e.target.value;
    renderCourseGrid();
  });

  // Category filter selection listener
  elements.categoryFilter.addEventListener('change', (e) => {
    state.filters.category = e.target.value;
    renderCourseGrid();
  });

  // Sort pill selection listener
  elements.sortPills.forEach(pill => {
    pill.addEventListener('click', () => {
      elements.sortPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      
      state.filters.sortBy = pill.dataset.sort;
      renderCourseGrid();
    });
  });

  elements.copyIDBtn.addEventListener('click', () => {
    copyProductId(elements.drawerCourseID.dataset.rawId || elements.drawerCourseID.textContent);
  });

  elements.drawerCourseID.addEventListener('click', () => {
    copyProductId(elements.drawerCourseID.dataset.rawId);
  });

  elements.drawerCourseID.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      copyProductId(elements.drawerCourseID.dataset.rawId);
    }
  });

  // ==========================================================================
  // App Bootup Execution
  // ==========================================================================
  initTheme();
  initCredentials();
});
