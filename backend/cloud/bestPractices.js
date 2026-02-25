const Parse = require('parse/node');
const config = require('../config/parse_config');

// Cloud Functions for Regulatory Best Practices

/**
 * Create best practice
 */
Parse.Cloud.define('createBestPractice', async (request) => {
  const user = request.user;
  const { 
    title, 
    description, 
    category, 
    jurisdiction, 
    regulation,
    implementationSteps,
    tags,
    relatedModules 
  } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to create best practices');
  }

  if (!title || !description || !category || !jurisdiction || !regulation) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Title, description, category, jurisdiction and regulation are required');
  }

  try {
    // Validate category
    const validCategories = ['kyc', 'aml', 'sanctions', 'pep', 'reporting', 'compliance', 'governance'];
    if (!validCategories.includes(category)) {
      throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Invalid category');
    }

    // Create best practice record
    const BestPractice = Parse.Object.extend('BestPractice');
    const bestPractice = new BestPractice();

    bestPractice.set('title', title);
    bestPractice.set('description', description);
    bestPractice.set('category', category);
    bestPractice.set('jurisdiction', jurisdiction);
    bestPractice.set('regulation', regulation);
    if (implementationSteps) {
      bestPractice.set('implementationSteps', implementationSteps);
    }
    if (tags) {
      bestPractice.set('tags', tags);
    }
    if (relatedModules) {
      bestPractice.set('relatedModules', relatedModules);
    }
    bestPractice.set('version', '1.0');
    bestPractice.set('status', 'published');
    bestPractice.set('createdBy', user.id);
    bestPractice.set('createdAt', new Date());

    await bestPractice.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'BEST_PRACTICE_CREATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      bestPracticeId: bestPractice.id,
      title,
      category,
      jurisdiction,
      regulation
    });
    await auditLog.save(null, { useMasterKey: true });

    return bestPractice.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get best practices
 */
Parse.Cloud.define('getBestPractices', async (request) => {
  const user = request.user;
  const { category, jurisdiction, regulation, tags, search, limit = 50, skip = 0 } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  try {
    const BestPractice = Parse.Object.extend('BestPractice');
    const query = new Parse.Query(BestPractice);

    if (category) {
      query.equalTo('category', category);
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
    return results.map(bp => bp.toJSON());
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Update best practice
 */
Parse.Cloud.define('updateBestPractice', async (request) => {
  const user = request.user;
  const { bestPracticeId, title, description, implementationSteps, tags, relatedModules } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to update best practices');
  }

  if (!bestPracticeId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Best practice ID is required');
  }

  try {
    const BestPractice = Parse.Object.extend('BestPractice');
    const query = new Parse.Query(BestPractice);
    const bestPractice = await query.get(bestPracticeId, { useMasterKey: true });

    if (!bestPractice) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Best practice not found');
    }

    const oldValues = {
      title: bestPractice.get('title'),
      description: bestPractice.get('description'),
      implementationSteps: bestPractice.get('implementationSteps'),
      tags: bestPractice.get('tags'),
      relatedModules: bestPractice.get('relatedModules')
    };

    // Update best practice fields
    if (title) bestPractice.set('title', title);
    if (description) bestPractice.set('description', description);
    if (implementationSteps) bestPractice.set('implementationSteps', implementationSteps);
    if (tags) bestPractice.set('tags', tags);
    if (relatedModules) bestPractice.set('relatedModules', relatedModules);

    // Increment version
    const currentVersion = parseFloat(bestPractice.get('version'));
    bestPractice.set('version', (currentVersion + 0.1).toFixed(1));

    bestPractice.set('updatedBy', user.id);
    bestPractice.set('updatedAt', new Date());

    await bestPractice.save(null, { useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'BEST_PRACTICE_UPDATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      bestPracticeId,
      title: bestPractice.get('title'),
      version: bestPractice.get('version'),
      changes: {
        title: title !== oldValues.title,
        description: description !== oldValues.description,
        implementationSteps: implementationSteps !== oldValues.implementationSteps,
        tags: tags !== oldValues.tags,
        relatedModules: relatedModules !== oldValues.relatedModules
      }
    });
    await auditLog.save(null, { useMasterKey: true });

    return bestPractice.toJSON();
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Delete best practice
 */
Parse.Cloud.define('deleteBestPractice', async (request) => {
  const user = request.user;
  const { bestPracticeId } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to delete best practices');
  }

  if (!bestPracticeId) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Best practice ID is required');
  }

  try {
    const BestPractice = Parse.Object.extend('BestPractice');
    const query = new Parse.Query(BestPractice);
    const bestPractice = await query.get(bestPracticeId, { useMasterKey: true });

    if (!bestPractice) {
      throw new Parse.Error(Parse.Error.OBJECT_NOT_FOUND, 'Best practice not found');
    }

    await bestPractice.destroy({ useMasterKey: true });

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'BEST_PRACTICE_DELETED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      bestPracticeId,
      title: bestPractice.get('title'),
      category: bestPractice.get('category'),
      jurisdiction: bestPractice.get('jurisdiction'),
      regulation: bestPractice.get('regulation')
    });
    await auditLog.save(null, { useMasterKey: true });

    return { success: true };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Get best practices for compliance
 */
Parse.Cloud.define('getComplianceBestPractices', async (request) => {
  const user = request.user;
  const { jurisdiction, regulation, category } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!jurisdiction || !regulation) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Jurisdiction and regulation are required');
  }

  try {
    const BestPractice = Parse.Object.extend('BestPractice');
    const query = new Parse.Query(BestPractice);

    query.equalTo('jurisdiction', jurisdiction);
    query.equalTo('regulation', regulation);

    if (category) {
      query.equalTo('category', category);
    }

    query.equalTo('status', 'published');
    query.descending('createdAt');

    const results = await query.find({ useMasterKey: true });

    // Group best practices by category
    const groupedPractices = {};
    for (const practice of results) {
      const practiceCategory = practice.get('category');
      if (!groupedPractices[practiceCategory]) {
        groupedPractices[practiceCategory] = [];
      }
      groupedPractices[practiceCategory].push(practice.toJSON());
    }

    return {
      jurisdiction,
      regulation,
      bestPractices: groupedPractices,
      retrievedAt: new Date()
    };
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Generate compliance roadmap
 */
Parse.Cloud.define('generateComplianceRoadmap', async (request) => {
  const user = request.user;
  const { jurisdiction, regulation, timeframe } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  // Check if user has admin role
  const adminRole = await checkUserRole(user, 'admin');
  if (!adminRole) {
    throw new Parse.Error(Parse.Error.OPERATION_FORBIDDEN, 'User does not have permission to generate compliance roadmaps');
  }

  if (!jurisdiction || !regulation) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Jurisdiction and regulation are required');
  }

  try {
    // Get best practices for the jurisdiction and regulation
    const BestPractice = Parse.Object.extend('BestPractice');
    const query = new Parse.Query(BestPractice);

    query.equalTo('jurisdiction', jurisdiction);
    query.equalTo('regulation', regulation);
    query.equalTo('status', 'published');
    const bestPractices = await query.find({ useMasterKey: true });

    // Generate roadmap based on best practices
    const roadmap = await generateRoadmap(bestPractices, timeframe);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'COMPLIANCE_ROADMAP_GENERATED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      jurisdiction,
      regulation,
      timeframe,
      milestonesCount: roadmap.milestones.length
    });
    await auditLog.save(null, { useMasterKey: true });

    return roadmap;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Generate roadmap
 */
async function generateRoadmap(bestPractices, timeframe) {
  const roadmap = {
    title: 'Compliance Implementation Roadmap',
    timeframe: timeframe || '12 months',
    milestones: []
  };

  // Define timeframes for different priority levels
  const timeframes = {
    critical: '1 month',
    high: '3 months',
    medium: '6 months',
    low: '12 months'
  };

  // Sort best practices by category and priority
  const categories = ['kyc', 'aml', 'sanctions', 'pep', 'reporting', 'compliance', 'governance'];
  const priorities = ['critical', 'high', 'medium', 'low'];

  let milestoneNumber = 1;
  for (const category of categories) {
    for (const priority of priorities) {
      const categoryPractices = bestPractices.filter(bp => 
        bp.category === category && bp.priority === priority
      );

      if (categoryPractices.length > 0) {
        const milestone = {
          number: milestoneNumber++,
          title: `${category.toUpperCase()} - ${priority.toUpperCase()} Priority`,
          category,
          priority,
          timeframe: timeframes[priority],
          practices: categoryPractices.map(bp => ({
            id: bp.id,
            title: bp.title,
            description: bp.description,
            implementationSteps: bp.implementationSteps
          })),
          dependencies: milestoneNumber > 1 ? [milestoneNumber - 1] : []
        };

        roadmap.milestones.push(milestone);
      }
    }
  }

  return roadmap;
}

/**
 * Assess compliance status
 */
Parse.Cloud.define('assessComplianceStatus', async (request) => {
  const user = request.user;
  const { jurisdiction, regulation } = request.params;

  if (!user) {
    throw new Parse.Error(Parse.Error.INVALID_SESSION_TOKEN, 'User not authenticated');
  }

  if (!jurisdiction || !regulation) {
    throw new Parse.Error(Parse.Error.VALIDATION_ERROR, 'Jurisdiction and regulation are required');
  }

  try {
    // Get best practices for the jurisdiction and regulation
    const BestPractice = Parse.Object.extend('BestPractice');
    const query = new Parse.Query(BestPractice);

    query.equalTo('jurisdiction', jurisdiction);
    query.equalTo('regulation', regulation);
    query.equalTo('status', 'published');
    const bestPractices = await query.find({ useMasterKey: true });

    // Assess current compliance status
    const complianceStatus = await assessCurrentCompliance(bestPractices);

    // Create audit log
    const AuditLog = Parse.Object.extend('AuditLog');
    const auditLog = new AuditLog();
    auditLog.set('action', 'COMPLIANCE_STATUS_ASSESSED');
    auditLog.set('userId', user.id);
    auditLog.set('userEmail', user.getEmail());
    auditLog.set('details', {
      jurisdiction,
      regulation,
      overallCompliance: complianceStatus.overallCompliance,
      categoriesCompliance: complianceStatus.categoriesCompliance
    });
    await auditLog.save(null, { useMasterKey: true });

    return complianceStatus;
  } catch (error) {
    throw new Parse.Error(Parse.Error.INTERNAL_SERVER_ERROR, error.message);
  }
});

/**
 * Assess current compliance
 */
async function assessCurrentCompliance(bestPractices) {
  const complianceStatus = {
    overallCompliance: {
      score: 0,
      level: 'unknown',
      gaps: []
    },
    categoriesCompliance: {}
  };

  const categories = ['kyc', 'aml', 'sanctions', 'pep', 'reporting', 'compliance', 'governance'];

  for (const category of categories) {
    const categoryPractices = bestPractices.filter(bp => bp.category === category);

    if (categoryPractices.length > 0) {
      const categoryCompliance = await assessCategoryCompliance(category, categoryPractices);
      complianceStatus.categoriesCompliance[category] = categoryCompliance;
    }
  }

  // Calculate overall compliance score
  const categoryScores = Object.values(complianceStatus.categoriesCompliance).map(c => c.score);
  if (categoryScores.length > 0) {
    complianceStatus.overallCompliance.score = categoryScores.reduce((a, b) => a + b, 0) / categoryScores.length;

    // Determine compliance level
    const score = complianceStatus.overallCompliance.score;
    if (score >= 90) {
      complianceStatus.overallCompliance.level = 'excellent';
    } else if (score >= 75) {
      complianceStatus.overallCompliance.level = 'good';
    } else if (score >= 60) {
      complianceStatus.overallCompliance.level = 'moderate';
    } else if (score >= 40) {
      complianceStatus.overallCompliance.level = 'needs_improvement';
    } else {
      complianceStatus.overallCompliance.level = 'critical';
    }
  }

  return complianceStatus;
}

/**
 * Assess category compliance
 */
async function assessCategoryCompliance(category, practices) {
  const categoryCompliance = {
    category,
    score: 0,
    implementedPractices: [],
    missingPractices: [],
    gaps: []
  };

  // In a real implementation, this would check which practices are implemented
  // For now, we'll simulate compliance assessment

  for (const practice of practices) {
    const isImplemented = Math.random() > 0.3; // 70% chance of being implemented

    if (isImplemented) {
      categoryCompliance.implementedPractices.push({
        id: practice.id,
        title: practice.title
      });
    } else {
      categoryCompliance.missingPractices.push({
        id: practice.id,
        title: practice.title,
        description: practice.description
      });
    }
  }

  // Calculate compliance score for category
  const totalPractices = practices.length;
  const implementedCount = categoryCompliance.implementedPractices.length;
  categoryCompliance.score = totalPractices > 0 ? (implementedCount / totalPractices) * 100 : 0;

  // Identify gaps
  if (categoryCompliance.missingPractices.length > 0) {
    categoryCompliance.gaps = categoryCompliance.missingPractices.map(mp => ({
      practiceId: mp.id,
      practiceTitle: mp.title,
      priority: 'high',
      estimatedEffort: 'medium',
      recommendedAction: 'Implement this best practice'
    }));
  }

  return categoryCompliance;
}
