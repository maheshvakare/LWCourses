const express = require('express');
const cors = require('cors');
const fetch = require('node-fetch');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Enable CORS and parse JSON bodies
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static assets from public directory
app.use(express.static(path.join(__dirname, 'public')));

// Demo data — Product IDs match Access → Course/Program ID in LearnWorlds admin
const MOCK_COURSES = [
  {
    id: "699d547447e800bbe60bbd90",
    product_type: "learning_program",
    title: "Leadership Transformation Program",
    description: "A structured learning program covering personal, relational, and team leadership practices.",
    summary: "Transform how you lead — from self-awareness through relationships to organizational impact.",
    cover_image: "https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=600&h=400&q=80",
    price: 0,
    discount_price: null,
    students_count: 0,
    rating: 0,
    category: "Leadership",
    difficulty: "All Levels",
    duration: "Program",
    author: "Academy Instructor",
    created_at: "2026-01-10T12:00:00Z",
    sections: [
      { title: "Program Path", lessons: ["Personal Leadership", "Relational Leadership", "4 - 4 - 2"] }
    ]
  },
  {
    id: "69c12f5ec600996b610d04d7",
    product_type: "course",
    title: "Personal Leadership",
    description: "Build self-leadership habits, clarity, and accountability.",
    summary: "Lead yourself first — mindset, priorities, and personal effectiveness.",
    cover_image: "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=600&h=400&q=80",
    price: 0,
    discount_price: null,
    students_count: 0,
    rating: 0,
    category: "Leadership",
    difficulty: "All Levels",
    duration: "N/A",
    author: "Academy Instructor",
    created_at: "2026-02-01T10:00:00Z",
    sections: []
  },
  {
    id: "69cd3fa3d52384f6ee069c41",
    product_type: "course",
    title: "Relational Leadership",
    description: "Develop trust, communication, and influence with others.",
    summary: "Lead through relationships — listening, feedback, and collaboration.",
    cover_image: "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=600&h=400&q=80",
    price: 0,
    discount_price: null,
    students_count: 0,
    rating: 0,
    category: "Leadership",
    difficulty: "All Levels",
    duration: "N/A",
    author: "Academy Instructor",
    created_at: "2026-02-15T08:30:00Z",
    sections: []
  },
  {
    id: "69ddbe619e8ae96b280fa670",
    product_type: "course",
    title: "4 - 4 - 2",
    description: "Apply the 4-4-2 leadership framework in practice.",
    summary: "Structured leadership model for teams and execution.",
    cover_image: "https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=600&h=400&q=80",
    price: 0,
    discount_price: null,
    students_count: 0,
    rating: 0,
    category: "Leadership",
    difficulty: "All Levels",
    duration: "N/A",
    author: "Academy Instructor",
    created_at: "2026-03-01T10:15:00Z",
    sections: []
  }
];

// LearnWorlds API v2 docs: https://www.learnworlds.dev/docs/api/
// Product ID = 24-char hex (e.g. 699d547447e800bbe60bbd90). Admin: Access → Course/Program ID.
// Applies to courses and learning programs. List: GET /admin/api/v2/courses?page=&per_page=
// Detail: GET /admin/api/v2/courses/{id}

function extractCoursesArray(data) {
  if (!data) return [];
  if (Array.isArray(data)) return data;

  let raw = data.data ?? data.courses ?? data.items ?? data.results ?? data;
  if (raw && !Array.isArray(raw) && Array.isArray(raw.courses)) raw = raw.courses;
  if (raw && !Array.isArray(raw) && Array.isArray(raw.items)) raw = raw.items;
  if (raw && !Array.isArray(raw) && Array.isArray(raw.results)) raw = raw.results;

  // Some responses use { data: { "<productId>": { title, ... } } }
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    const entries = Object.entries(raw);
    if (entries.length && entries.every(([, v]) => v && typeof v === 'object' && !Array.isArray(v))) {
      return entries.map(([key, v]) => ({
        ...v,
        id: isLikelyProductId(key) ? key : getInternalCourseId(v),
        slug: getCourseSlug(v) || (!isLikelyProductId(key) ? key : null)
      }));
    }
  }

  return Array.isArray(raw) ? raw : [];
}

function isLikelyProductId(id) {
  return typeof id === 'string' && /^[a-f0-9]{24}$/i.test(id);
}

function normalizeIdValue(value) {
  if (value == null) return null;
  if (typeof value === 'object' && value.$oid) return String(value.$oid);
  const s = String(value).trim();
  return s || null;
}

// API `id` is often the public slug; hex Product ID is usually in product_id / course_id.
function scanObjectForHexProductId(obj, depth = 0, skipKeys = new Set()) {
  if (!obj || depth > 8) return null;

  if (typeof obj === 'string') {
    return isLikelyProductId(obj) ? obj : null;
  }

  if (Array.isArray(obj)) {
    for (const item of obj) {
      const hit = scanObjectForHexProductId(item, depth + 1, skipKeys);
      if (hit) return hit;
    }
    return null;
  }

  if (typeof obj !== 'object') return null;

  const priorityKeys = [
    'product_id', 'productId', 'course_id', 'courseId', 'program_id', 'programId',
    '_id', 'internal_id', 'internalId', 'object_id', 'objectId', 'mongo_id', 'mongoId',
    'lw_id', 'resource_id', 'identifier', 'id'
  ];

  for (const key of priorityKeys) {
    if (skipKeys.has(key) || obj[key] == null) continue;
    const hit = scanObjectForHexProductId(obj[key], depth + 1, skipKeys);
    if (hit) return hit;
  }

  for (const [key, value] of Object.entries(obj)) {
    if (skipKeys.has(key) || priorityKeys.includes(key)) continue;
    const hit = scanObjectForHexProductId(value, depth + 1, skipKeys);
    if (hit) return hit;
  }

  return null;
}

// Product ID = Access → Course/Program ID (24-char hex). Never use public URL slug as Product ID.
function getInternalCourseId(course) {
  if (!course || typeof course !== 'object') return null;

  const nested = course.product || course.course || course.resource || course.access;
  const explicitFields = [
    course.product_id,
    course.productId,
    course.course_id,
    course.courseId,
    course.program_id,
    course.programId,
    course.internal_id,
    course.object_id,
    course.mongo_id,
    nested?.product_id,
    nested?.productId,
    nested?.course_id,
    nested?.courseId,
    nested?.id,
    nested?._id
  ];

  for (const value of explicitFields) {
    const normalized = normalizeIdValue(value);
    if (isLikelyProductId(normalized)) return normalized;
  }

  const fromId = normalizeIdValue(course._id) || normalizeIdValue(course.id);
  if (isLikelyProductId(fromId)) return fromId;

  return scanObjectForHexProductId(course, 0, new Set([
    'slug', 'page_slug', 'url_slug', 'public_url', 'title', 'name', 'description', 'summary'
  ]));
}

function getCourseSlug(course) {
  if (!course || typeof course !== 'object') return null;
  const explicit = course.slug || course.page_slug || course.url_slug || course.public_url;
  if (explicit) return String(explicit).trim();
  const fromId = normalizeIdValue(course.id);
  if (fromId && !isLikelyProductId(fromId)) return fromId;
  return null;
}

// Fallback when API only exposes slug (uleadspace — from admin Access → Course ID)
const SLUG_TO_PRODUCT_ID = {
  'personal-leadership': '69c12f5ec600996b610d04d7',
  'relational-leadership': '69cd3fa3d52384f6ee069c41',
  '4-4-2': '69ddbe619e8ae96b280fa670',
  'leadership-transformation-program': '699d547447e800bbe60bbd90'
};

function lookupProductIdBySlug(slug) {
  if (!slug) return null;
  const key = String(slug).trim().toLowerCase();
  return SLUG_TO_PRODUCT_ID[key] || null;
}

function getProductType(c) {
  const raw = c.product_type ?? c.type ?? c.content_type ?? c.productType;
  if (!raw) return 'course';
  const s = String(raw).toLowerCase();
  if (s.includes('program') || s === 'learning_program') return 'learning_program';
  return 'course';
}

function mapLearnWorldsCourse(c) {
  const slug = getCourseSlug(c);
  const internalId = getInternalCourseId(c) || lookupProductIdBySlug(slug);
  return {
    id: internalId,
    product_id: internalId,
    product_type: getProductType(c),
    slug,
    title: c.title || c.name || 'Untitled Course',
    description: c.description || '',
    summary: c.summary || c.short_description || '',
    cover_image: c.cover_image || c.image || c.thumbnail || 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=600&h=400&q=80',
    price: parseFloat(c.price ?? c.final_price) || 0.0,
    discount_price: c.discount_price != null ? parseFloat(c.discount_price) : null,
    students_count: c.users_count ?? c.students_count ?? c.enrolled_users ?? 0,
    rating: parseFloat(c.rating) || 0.0,
    category: c.category || c.category_name || 'General',
    created_at: c.created_at || c.created || new Date().toISOString(),
    status: c.status || c.access || null
  };
}

async function fetchCourseDetail(schoolDomain, accessToken, clientId, lookupKey) {
  const url = `https://${schoolDomain}/admin/api/v2/courses/${encodeURIComponent(lookupKey)}`;
  const data = await learnworldsRequest(url, 'GET', {
    'Authorization': `Bearer ${accessToken}`,
    'Lw-Client': clientId
  });
  return data.course || data.data || data;
}

async function enrichCoursesWithProductIds(schoolDomain, accessToken, clientId, rawCourses) {
  const enriched = [];

  for (const raw of rawCourses) {
    const slug = getCourseSlug(raw);
    let hexId = getInternalCourseId(raw) || lookupProductIdBySlug(slug);
    let detail = null;

    if (!hexId && slug) {
      try {
        detail = await fetchCourseDetail(schoolDomain, accessToken, clientId, slug);
        const merged = { ...raw, ...detail };
        hexId = getInternalCourseId(merged) || lookupProductIdBySlug(getCourseSlug(merged));
      } catch (err) {
        console.warn(`Could not resolve Product ID for "${raw.title || slug}":`, err.message);
        hexId = hexId || lookupProductIdBySlug(slug);
      }
    }

    const merged = detail ? { ...raw, ...detail } : raw;
    enriched.push({
      ...merged,
      id: hexId,
      slug: getCourseSlug(merged) || slug
    });
  }

  return enriched;
}

async function tryFetchLearnWorldsCollection(schoolDomain, accessToken, clientId, collection) {
  try {
    const url = `https://${schoolDomain}/admin/api/v2/${collection}?page=1&per_page=100`;
    const data = await learnworldsRequest(url, 'GET', {
      'Authorization': `Bearer ${accessToken}`,
      'Lw-Client': clientId
    });
    return extractCoursesArray(data);
  } catch {
    return [];
  }
}

async function fetchAllLearnWorldsCourses(schoolDomain, accessToken, clientId) {
  const allRaw = [];
  let page = 1;
  const perPage = 100;

  while (true) {
    const url = `https://${schoolDomain}/admin/api/v2/courses?page=${page}&per_page=${perPage}`;
    const data = await learnworldsRequest(url, 'GET', {
      'Authorization': `Bearer ${accessToken}`,
      'Lw-Client': clientId
    });

    const batch = extractCoursesArray(data);
    allRaw.push(...batch);

    const meta = data.meta || data.pagination || {};
    const totalPages = meta.total_pages ?? meta.totalPages;
    if (totalPages != null) {
      if (page >= totalPages) break;
    } else if (batch.length < perPage) {
      break;
    }
    page += 1;
    if (page > 200) break; // safety cap
  }

  const [products, programs] = await Promise.all([
    tryFetchLearnWorldsCollection(schoolDomain, accessToken, clientId, 'products'),
    tryFetchLearnWorldsCollection(schoolDomain, accessToken, clientId, 'learning_programs')
  ]);

  const combined = [...allRaw, ...products, ...programs];
  const bySlug = new Map();
  for (const item of combined) {
    const slug = getCourseSlug(item);
    if (!slug) continue;
    const existing = bySlug.get(slug);
    const hex = getInternalCourseId(item);
    if (!existing || (hex && !getInternalCourseId(existing))) {
      bySlug.set(slug, item);
    }
  }

  const deduped = bySlug.size ? [...bySlug.values()] : combined;
  return enrichCoursesWithProductIds(schoolDomain, accessToken, clientId, deduped);
}

// Helper to send request to LearnWorlds
async function learnworldsRequest(url, method, headers, bodyData = null) {
  const options = {
    method,
    headers: {
      ...headers,
      'Accept': 'application/json'
    }
  };

  if (bodyData) {
    options.headers['Content-Type'] = 'application/x-www-form-urlencoded';
    options.body = `data=${encodeURIComponent(JSON.stringify(bodyData))}`;
  }

  const response = await fetch(url, options);
  
  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`LearnWorlds API responded with ${response.status}: ${errorText}`);
  }

  return await response.json();
}

// REST Endpoint: Authenticate client and return token details
app.post('/api/connect', async (req, res) => {
  const { school_domain, client_id, client_secret } = req.body;

  if (!school_domain || !client_id || !client_secret) {
    return res.status(400).json({ success: false, error: 'Missing required credentials' });
  }

  // Clean school domain (remove protocol or trailing slash if entered)
  let cleanDomain = school_domain.replace(/^(https?:\/\/)?(www\.)?/, '').replace(/\/$/, '');
  const authUrl = `https://${cleanDomain}/admin/api/oauth2/access_token`;

  try {
    const payload = {
      client_id: client_id,
      client_secret: client_secret,
      grant_type: 'client_credentials'
    };

    const data = await learnworldsRequest(authUrl, 'POST', {
      'Lw-Client': client_id
    }, payload);

    if (data && data.success && data.tokenData) {
      return res.json({
        success: true,
        access_token: data.tokenData.access_token,
        expires_in: data.tokenData.expires_in,
        school_domain: cleanDomain,
        client_id: client_id
      });
    } else {
      return res.status(401).json({
        success: false,
        error: data.errors && data.errors.length ? data.errors.join(', ') : 'Authentication failed'
      });
    }
  } catch (err) {
    console.error('Error connecting to LearnWorlds:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// REST Endpoint: Proxy request to list courses
app.get('/api/courses', async (req, res) => {
  const isMock = req.headers['x-mock-mode'] === 'true';
  
  if (isMock) {
    return res.json({ success: true, courses: MOCK_COURSES });
  }

  const accessToken = req.headers['x-access-token'];
  const clientId = req.headers['x-client-id'];
  const schoolDomain = req.headers['x-school-domain'];

  if (!accessToken || !clientId || !schoolDomain) {
    return res.status(400).json({ success: false, error: 'Missing headers' });
  }

  try {
    const rawCourses = await fetchAllLearnWorldsCourses(schoolDomain, accessToken, clientId);
    const courses = rawCourses.map(mapLearnWorldsCourse);
    const withIds = courses.filter(c => c.id).length;

    res.json({
      success: true,
      courses,
      total: courses.length,
      with_product_ids: withIds,
      missing_product_ids: courses.length - withIds
    });
  } catch (err) {
    console.error('Error fetching courses:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// REST Endpoint: Proxy request to get a specific course
app.get('/api/courses/:id', async (req, res) => {
  const courseId = req.params.id;
  const isMock = req.headers['x-mock-mode'] === 'true';

  if (isMock) {
    const course = MOCK_COURSES.find(c => c.id === courseId);
    if (course) {
      return res.json({ success: true, course });
    } else {
      return res.status(404).json({ success: false, error: 'Course not found' });
    }
  }

  const accessToken = req.headers['x-access-token'];
  const clientId = req.headers['x-client-id'];
  const schoolDomain = req.headers['x-school-domain'];

  if (!accessToken || !clientId || !schoolDomain) {
    return res.status(400).json({ success: false, error: 'Missing headers' });
  }

  const url = `https://${schoolDomain}/admin/api/v2/courses/${courseId}`;

  try {
    const data = await learnworldsRequest(url, 'GET', {
      'Authorization': `Bearer ${accessToken}`,
      'Lw-Client': clientId
    });

    const c = data.course || data.data || data;
    const course = {
      ...mapLearnWorldsCourse(c),
      duration: c.duration || c.total_duration || 'N/A',
      author: c.author || c.instructor || 'School Instructor',
      difficulty: c.difficulty || c.level || 'All Levels',
      sections: Array.isArray(c.sections) ? c.sections.map(s => ({
        title: s.title || 'Section',
        lessons: Array.isArray(s.lessons) ? s.lessons.map(l => l.title || l) : []
      })) : []
    };

    if (!course.id) {
      return res.status(404).json({ success: false, error: 'Course not found or missing internal Product ID' });
    }

    res.json({ success: true, course });
  } catch (err) {
    console.error('Error fetching course detail:', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Wildcard routes served by frontend spa
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`================================================`);
  console.log(` LearnWorlds Course Listing App Started!`);
  console.log(` Access Frontend: http://localhost:${PORT}`);
  console.log(`================================================`);
});
