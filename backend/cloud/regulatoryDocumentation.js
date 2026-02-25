const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Regulatory Documentation

/**
 * Create regulatory documentation
 */
Parse.Cloud.define('createRegulatoryDoc', async (request) => {
  const user = request.user;
  const { 
    title, 
    content, 
    docType, 
    jurisdiction, 
    regulation,
    effectiveDate,
    tags,
    relatedModules 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create regulatory documentation');
  }

  if (!title || !content || !docType || !jurisdiction || !regulation) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Title, content, document type, jurisdiction and regulation are required');
  }

  try {
    // Validate document type
    const validDocTypes = ['policy', 'procedure', 'guideline', 'compliance_checklist', 'reporting_requirement'];
    if (!validDocTypes.includes(docType)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid document type');
    }

    // Create regulatory documentation record
    const RegulatoryDoc = Parse.Object.extend('RegulatoryDoc');
    const doc = new RegulatoryDoc();

    doc.set('title', title);
    doc.set('content', content);
    doc.set('docType', docType);
    doc.set('jurisdiction', jurisdiction);
    doc.set('regulation', regulation);
    if (effectiveDate) {
      doc.set('effectiveDate', new Date(effectiveDate));
    }
    if (tags) {
      doc.set('tags', tags);
    }
    if (relatedModules) {
      doc.set('relatedModules', relatedModules);
    }
    doc.set('version', '1.0');
    doc.set('status', 'published');
    doc.set('createdBy', user.id);
    doc.set('createdAt', new Date());

    await doc.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'REGULATORY_DOC_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      docId: doc.id,
      title,
      docType,
      jurisdiction,
      regulation
    });
    await auditLog.save(null, { useMasterKey: true });

    return doc.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get regulatory documentation
 */
Parse.Cloud.define('getRegulatoryDocs', async (request) => {
  const user = request.user;
  const { docType, jurisdiction, regulation, tags, search, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const RegulatoryDoc = Parse.Object.extend('RegulatoryDoc');
    const query = new Parse.Query(RegulatoryDoc);

    if (docType) {
      query.equalTo('docType', docType);
    }

    if (jurisdiction) {
      query.equalTo('jurisdiction', jurisdiction);
    }

    if (regulation) {
      query.equalTo('regulation', regulation);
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
 * Update regulatory documentation
 */
Parse.Cloud.define('updateRegulatoryDoc', async (request) => {
  const user = request.user;
  const { docId, title, content, effectiveDate, tags, relatedModules } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update regulatory documentation');
  }

  if (!docId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Document ID is required');
  }

  try {
    const RegulatoryDoc = Parse.Object.extend('RegulatoryDoc');
    const query = new Parse.Query(RegulatoryDoc);
    const doc = await query.get(docId, { useMasterKey: true });

    if (!doc) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Regulatory documentation not found');
    }

    const oldValues = {
      title: doc.get('title'),
      content: doc.get('content'),
      effectiveDate: doc.get('effectiveDate'),
      tags: doc.get('tags'),
      relatedModules: doc.get('relatedModules')
    };

    // Update document fields
    if (title) doc.set('title', title);
    if (content) doc.set('content', content);
    if (effectiveDate) doc.set('effectiveDate', new Date(effectiveDate));
    if (tags) doc.set('tags', tags);
    if (relatedModules) doc.set('relatedModules', relatedModules);

    // Increment version
    const currentVersion = parseFloat(doc.get('version'));
    doc.set('version', (currentVersion + 0.1).toFixed(1));

    doc.set('updatedBy', user.id);
    doc.set('updatedAt', new Date());

    await doc.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'REGULATORY_DOC_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      docId,
      title: doc.get('title'),
      version: doc.get('version'),
      changes: {
        title: title !== oldValues.title,
        content: content !== oldValues.content,
        effectiveDate: effectiveDate !== oldValues.effectiveDate,
        tags: tags !== oldValues.tags,
        relatedModules: relatedModules !== oldValues.relatedModules
      }
    });
    await auditLog.save(null, { useMasterKey: true });

    return doc.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Delete regulatory documentation
 */
Parse.Cloud.define('deleteRegulatoryDoc', async (request) => {
  const user = request.user;
  const { docId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to delete regulatory documentation');
  }

  if (!docId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Document ID is required');
  }

  try {
    const RegulatoryDoc = Parse.Object.extend('RegulatoryDoc');
    const query = new Parse.Query(RegulatoryDoc);
    const doc = await query.get(docId, { useMasterKey: true });

    if (!doc) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Regulatory documentation not found');
    }

    await doc.destroy({ useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'REGULATORY_DOC_DELETED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      docId,
      title: doc.get('title'),
      docType: doc.get('docType'),
      jurisdiction: doc.get('jurisdiction'),
      regulation: doc.get('regulation')
    });
    await auditLog.save(null, { useMasterKey: true });

    return { success: true };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Generate compliance checklist
 */
Parse.Cloud.define('generateComplianceChecklist', async (request) => {
  const user = request.user;
  const { jurisdiction, regulation, docType } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to generate compliance checklists');
  }

  if (!jurisdiction || !regulation) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Jurisdiction and regulation are required');
  }

  try {
    // Get regulatory documentation
    const RegulatoryDoc = Parse.Object.extend('RegulatoryDoc');
    const query = new Parse.Query(RegulatoryDoc);
    query.equalTo('jurisdiction', jurisdiction);
    query.equalTo('regulation', regulation);

    if (docType) {
      query.equalTo('docType', docType);
    }

    query.equalTo('status', 'published');
    const docs = await query.find({ useMasterKey: true });

    // Generate checklist from documents
    const checklist = await generateChecklistFromDocs(docs);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'COMPLIANCE_CHECKLIST_GENERATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      jurisdiction,
      regulation,
      docType,
      itemsCount: checklist.items.length
    });
    await auditLog.save(null, { useMasterKey: true });

    return {
      jurisdiction,
      regulation,
      checklist,
      generatedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Generate checklist from documents
 */
async function generateChecklistFromDocs(docs) {
  const checklist = {
    title: 'Compliance Checklist',
    items: []
  };

  for (const doc of docs) {
    const docContent = doc.get('content');
    const docType = doc.get('docType');

    // Extract checklist items based on document type
    switch (docType) {
      case 'policy':
        checklist.items.push({
          type: 'policy',
          title: doc.get('title'),
          description: `Verify compliance with ${doc.get('title')}`,
          documentId: doc.id,
          required: true,
          frequency: 'continuous'
        });
        break;
      case 'procedure':
        checklist.items.push({
          type: 'procedure',
          title: doc.get('title'),
          description: `Follow procedure: ${doc.get('title')}`,
          documentId: doc.id,
          required: true,
          frequency: 'as_needed'
        });
        break;
      case 'guideline':
        checklist.items.push({
          type: 'guideline',
          title: doc.get('title'),
          description: `Review guideline: ${doc.get('title')}`,
          documentId: doc.id,
          required: false,
          frequency: 'periodic'
        });
        break;
      case 'compliance_checklist':
        checklist.items.push({
          type: 'checklist',
          title: doc.get('title'),
          description: `Complete checklist: ${doc.get('title')}`,
          documentId: doc.id,
          required: true,
          frequency: 'scheduled'
        });
        break;
      case 'reporting_requirement':
        checklist.items.push({
          type: 'reporting',
          title: doc.get('title'),
          description: `Submit report: ${doc.get('title')}`,
          documentId: doc.id,
          required: true,
          frequency: 'scheduled'
        });
        break;
    }
  }

  return checklist;
}

/**
 * Track compliance status
 */
Parse.Cloud.define('trackComplianceStatus', async (request) => {
  const user = request.user;
  const { jurisdiction, regulation, checklistId, status, notes } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to track compliance status');
  }

  if (!jurisdiction || !regulation || !checklistId || !status) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Jurisdiction, regulation, checklist ID and status are required');
  }

  try {
    // Create compliance status record
    const ComplianceStatus = Parse.Object.extend('ComplianceStatus');
    const complianceStatus = new ComplianceStatus();

    complianceStatus.set('jurisdiction', jurisdiction);
    complianceStatus.set('regulation', regulation);
    complianceStatus.set('checklistId', checklistId);
    complianceStatus.set('status', status); // 'compliant', 'non_compliant', 'partially_compliant'
    complianceStatus.set('notes', notes || '');
    complianceStatus.set('trackedBy', user.id);
    complianceStatus.set('trackedAt', new Date());

    await complianceStatus.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'COMPLIANCE_STATUS_TRACKED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      complianceStatusId: complianceStatus.id,
      jurisdiction,
      regulation,
      status
    });
    await auditLog.save(null, { useMasterKey: true });

    return complianceStatus.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get compliance status
 */
Parse.Cloud.define('getComplianceStatus', async (request) => {
  const user = request.user;
  const { jurisdiction, regulation, startDate, endDate } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to view compliance status');
  }

  try {
    const ComplianceStatus = Parse.Object.extend('ComplianceStatus');
    const query = new Parse.Query(ComplianceStatus);

    if (jurisdiction) {
      query.equalTo('jurisdiction', jurisdiction);
    }

    if (regulation) {
      query.equalTo('regulation', regulation);
    }

    if (startDate) {
      query.greaterThanOrEqualTo('trackedAt', new Date(startDate));
    }

    if (endDate) {
      query.lessThanOrEqualTo('trackedAt', new Date(endDate));
    }

    query.descending('trackedAt');
    query.limit(100);

    const results = await query.find({ useMasterKey: true });
    return results.map(s => s.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});
