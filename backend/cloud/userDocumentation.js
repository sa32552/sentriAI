const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for User Documentation

/**
 * Create user documentation
 */
Parse.Cloud.define('createUserDoc', async (request) => {
  const user = request.user;
  const { 
    title, 
    content, 
    docType, 
    category, 
    tags,
    relatedFeatures 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create user documentation');
  }

  if (!title || !content || !docType) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Title, content and document type are required');
  }

  try {
    // Validate document type
    const validDocTypes = ['guide', 'tutorial', 'faq', 'best_practices', 'troubleshooting'];
    if (!validDocTypes.includes(docType)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid document type');
    }

    // Create user documentation record
    const UserDoc = Parse.Object.extend('UserDoc');
    const doc = new UserDoc();

    doc.set('title', title);
    doc.set('content', content);
    doc.set('docType', docType);
    doc.set('category', category || 'general');
    if (tags) {
      doc.set('tags', tags);
    }
    if (relatedFeatures) {
      doc.set('relatedFeatures', relatedFeatures);
    }
    doc.set('version', '1.0');
    doc.set('status', 'published');
    doc.set('createdBy', user.id);
    doc.set('createdAt', new Date());

    await doc.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'USER_DOC_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      docId: doc.id,
      title,
      docType,
      category
    });
    await auditLog.save(null, { useMasterKey: true });

    return doc.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get user documentation
 */
Parse.Cloud.define('getUserDocs', async (request) => {
  const user = request.user;
  const { docType, category, tags, search, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const UserDoc = Parse.Object.extend('UserDoc');
    const query = new Parse.Query(UserDoc);

    if (docType) {
      query.equalTo('docType', docType);
    }

    if (category) {
      query.equalTo('category', category);
    }

    if (tags && tags.length > 0) {
      query.containedIn('tags', tags);
    }

    if (search) {
      query.matches('title', search, 'i');
    }

    query.equalTo('status', 'published');
    query.descending('createdAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(d => d.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update user documentation
 */
Parse.Cloud.define('updateUserDoc', async (request) => {
  const user = request.user;
  const { docId, title, content, category, tags, relatedFeatures } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update user documentation');
  }

  if (!docId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Document ID is required');
  }

  try {
    const UserDoc = Parse.Object.extend('UserDoc');
    const query = new Parse.Query(UserDoc);
    const doc = await query.get(docId, { useMasterKey: true });

    if (!doc) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'User documentation not found');
    }

    const oldValues = {
      title: doc.get('title'),
      content: doc.get('content'),
      category: doc.get('category'),
      tags: doc.get('tags'),
      relatedFeatures: doc.get('relatedFeatures')
    };

    // Update document fields
    if (title) doc.set('title', title);
    if (content) doc.set('content', content);
    if (category) doc.set('category', category);
    if (tags) doc.set('tags', tags);
    if (relatedFeatures) doc.set('relatedFeatures', relatedFeatures);

    // Increment version
    const currentVersion = parseFloat(doc.get('version'));
    doc.set('version', (currentVersion + 0.1).toFixed(1));

    doc.set('updatedBy', user.id);
    doc.set('updatedAt', new Date());

    await doc.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'USER_DOC_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      docId,
      title: doc.get('title'),
      version: doc.get('version'),
      changes: {
        title: title !== oldValues.title,
        content: content !== oldValues.content,
        category:nalités: category !== oldValues.category,
        tags: tags !== oldValues.tags,
        relatedFeatures: relatedFeatures !== oldValues.relatedFeatures
      }
    });
    await auditLog.save(null, { useMasterKey: true });

    return doc.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Delete user documentation
 */
Parse.Cloud.define('deleteUserDoc', async (request) => {
  const user = request.user;
  const { docId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to delete user documentation');
  }

  if (!docId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Document ID is required');
  }

  try {
    const UserDoc = Parse.Object.extend('UserDoc');
    const query = new Parse.Query(UserDoc);
    const doc = await query.get(docId, { useMasterKey: true });

    if (!doc) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'User documentation not found');
    }

    await doc.destroy({ useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'USER_DOC_DELETED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      docId,
      title: doc.get('title'),
      docType: doc.get('docType')
    });
    await auditLog.save(null, { useMasterKey: true });

    return { success: true };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Create FAQ
 */
Parse.Cloud.define('createFAQ', async (request) => {
  const user = request.user;
  const { question, answer, category, tags, priority } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create FAQs');
  }

  if (!question || !answer) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Question and answer are required');
  }

  try {
    // Create FAQ record
    const FAQ = Parse.Object.extend('FAQ');
    const faq = new FAQ();

    faq.set('question', question);
    faq.set('answer', answer);
    faq.set('category', category || 'general');
    if (tags) {
      faq.set('tags', tags);
    }
    faq.set('priority', priority || 5);
    faq.set('status', 'published');
    faq.set('createdBy', user.id);
    faq.set('createdAt', new Date());

    await faq.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'FAQ_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      faqId: faq.id,
      question,
      category,
      priority
    });
    await auditLog.save(null, { useMasterKey: true });

    return faq.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get FAQs
 */
Parse.Cloud.define('getFAQs', async (request) => {
  const user = request.user;
  const { category, tags, search, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const FAQ = Parse.Object.extend('FAQ');
    const query = new Parse.Query(FAQ);

    if (category) {
      query.equalTo('category', category);
    }

    if (tags && tags.length > 0) {
      query.containedIn('tags', tags);
    }

    if (search) {
      query.matches('question', search, 'i');
    }

    query.equalTo('status', 'published');
    query.ascending('priority');
    query.descending('createdAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(f => f.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update FAQ
 */
Parse.Cloud.define('updateFAQ', async (request) => {
  const user = request.user;
  const { faqId, question, answer, category, tags, priority } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update FAQs');
  }

  if (!faqId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'FAQ ID is required');
  }

  try {
    const FAQ = Parse.Object.extend('FAQ');
    const query = new Parse.Query(FAQ);
    const faq = await query.get(faqId, { useMasterKey: true });

    if (!faq) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'FAQ not found');
    }

    const oldValues = {
      question: faq.get('question'),
      answer: faq.get('answer'),
      category: faq.get('category'),
      tags: faq.get('tags'),
      priority: faq.get('priority')
    };

    // Update FAQ fields
    if (question) faq.set('question', question);
    if (answer) faq.set('answer', answer);
    if (category) faq.set('category', category);
    if (tags) faq.set('tags', tags);
    if (priority) faq.set('priority', priority);

    faq.set('updatedBy', user.id);
    faq.set('updatedAt', new Date());

    await faq.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'FAQ_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      faqId,
      question: faq.get('question'),
      changes: {
        question: question !== oldValues.question,
        answer: answer !== oldValues.answer,
        category: category !== oldValues.category,
        tags: tags !== oldValues.tags,
        priority: priority !== oldValues.priority
      }
    });
    await auditLog.save(null, { useMasterKey: true });

    return faq.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Delete FAQ
 */
Parse.Cloud.define('deleteFAQ', async (request) => {
  const user = request.user;
  const { faqId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to delete FAQs');
  }

  if (!faqId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'FAQ ID is required');
  }

  try {
    const FAQ = Parse.Object.extend('FAQ');
    const query = new Parse.Query(FAQ);
    const faq = await query.get(faqId, { useMasterKey: true });

    if (!faq) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'FAQ not found');
    }

    await faq.destroy({ useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'FAQ_DELETED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      faqId,
      question: faq.get('question'),
      category: faq.get('category')
    });
    await auditLog.save(null, { useMasterKey: true });

    return { success: true };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Create tutorial
 */
Parse.Cloud.define('createTutorial', async (request) => {
  const user = request.user;
  const { 
    title, 
    content, 
    category, 
    difficulty,
    estimatedTime,
    tags,
    relatedFeatures 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create tutorials');
  }

  if (!title || !content) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Title and content are required');
  }

  try {
    // Create tutorial record
    const Tutorial = Parse.Object.extend('Tutorial');
    const tutorial = new Tutorial();

    tutorial.set('title', title);
    tutorial.set('content', content);
    tutorial.set('category', category || 'general');
    tutorial.set('difficulty', difficulty || 'beginner');
    tutorial.set('estimatedTime', estimatedTime || 10); // minutes
    if (tags) {
      tutorial.set('tags', tags);
    }
    if (relatedFeatures) {
      tutorial.set('relatedFeatures', relatedFeatures);
    }
    tutorial.set('version', '1.0');
    tutorial.set('status', 'published');
    tutorial.set('createdBy', user.id);
    tutorial.set('createdAt', new Date());

    await tutorial.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'TUTORIAL_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      tutorialId: tutorial.id,
      title,
      category,
      difficulty
    });
    await auditLog.save(null, { useMasterKey: true });

    return tutorial.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get tutorials
 */
Parse.Cloud.define('getTutorials', async (request) => {
  const user = request.user;
  const { category, difficulty, tags, search, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const Tutorial = Parse.Object.extend('Tutorial');
    const query = new Parse.Query(Tutorial);

    if (category) {
      query.equalTo('category', category);
    }

    if (difficulty) {
      query.equalTo('difficulty', difficulty);
    }

    if (tags && tags.length > 0) {
      query.containedIn('tags', tags);
    }

    if (search) {
      query.matches('title', search, 'i');
    }

    query.equalTo('status', 'published');
    query.descending('createdAt');
    query.limit(limit);
    query.skip(skip);

    const results = await query.find({ useMasterKey: true });
    return results.map(t => t.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update tutorial
 */
Parse.Cloud.define('updateTutorial', async (request) => {
  const user = request.user;
  const { tutorialId, title, content, category, difficulty, estimatedTime, tags, relatedFeatures } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update tutorials');
  }

  if (!tutorialId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Tutorial ID is required');
  }

  try {
    const Tutorial = Parse.Object.extend('Tutorial');
    const query = new Parse.Query(Tutorial);
    const tutorial = await query.get(tutorialId, { useMasterKey: true });

    if (!tutorial) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Tutorial not found');
    }

    const oldValues = {
      title: tutorial.get('title'),
      content: tutorial.get('content'),
      category: tutorial.get('category'),
      difficulty: tutorial.get('difficulty'),
      estimatedTime: tutorial.get('estimatedTime'),
      tags: tutorial.get('tags'),
      relatedFeatures: tutorial.get('relatedFeatures')
    };

    // Update tutorial fields
    if (title) tutorial.set('title', title);
    if (content) tutorial.set('content', content);
    if (category) tutorial.set('category', category);
    if (difficulty) tutorial.set('difficulty', difficulty);
    if (estimatedTime) tutorial.set('estimatedTime', estimatedTime);
    if (tags) tutorial.set('tags', tags);
    if (relatedFeatures) tutorial.set('relatedFeatures', relatedFeatures);

    // Increment version
    const currentVersion = parseFloat(tutorial.get('version'));
    tutorial.set('version', (currentVersion + 0.1).toFixed(1));

    tutorial.set('updatedBy', user.id);
    tutorial.set('updatedAt', new Date());

    await tutorial.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'TUTORIAL_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      tutorialId,
      title: tutorial.get('title'),
      version: tutorial.get('version'),
      changes: {
        title: title !== oldValues.title,
        content: content !== oldValues.content,
        category: category !== oldValues.category,
        difficulty: difficulty !== oldValues.difficulty,
        estimatedTime: estimatedTime !== oldValues.estimatedTime,
        tags: tags !== oldValues.tags,
        relatedFeatures: relatedFeatures !== oldValues.relatedFeatures
      }
    });
    await auditLog.save(null, { useMasterKey: true });

    return tutorial.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Delete tutorial
 */
Parse.Cloud.define('deleteTutorial', async (request) => {
  const user = request.user;
  const { tutorialId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to delete tutorials');
  }

  if (!tutorialId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Tutorial ID is required');
  }

  try {
    const Tutorial = Parse.Object.extend('Tutorial');
    const query = new Parse.Query(Tutorial);
    const tutorial = await query.get(tutorialId, { useMasterKey: true });

    if (!tutorial) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Tutorial not found');
    }

    await tutorial.destroy({ useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'TUTORIAL_DELETED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      tutorialId,
      title: tutorial.get('title'),
      category: tutorial.get('category')
    });
    await auditLog.save(null, { useMasterKey: true });

    return { success: true };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});
