const XLSX = require('xlsx');
const ExcelJS = require('exceljs');
const ExcelImportService = require('../services/excelImportService');

const getModels = () => require('../models');

/**
 * Import curriculum from Excel/CSV file
 */
exports.importCurriculum = async (req, res, next) => {
  try {
    const models = getModels();
    const userId = req.userId;
    const importService = new ExcelImportService(models);

    let normalizedRows = [];
    let detectedTitle = '';

    if (req.file) {
      const fileBuffer = req.file.buffer;
      const filename = req.file.originalname;

      // Parse the file
      const parsed = await importService.parseFile(fileBuffer, filename);
      detectedTitle = parsed.detectedTitle;

      if (parsed.rows.length === 0) {
        return res.status(400).json({ success: false, message: 'No data rows found in file' });
      }

      // Normalize rows
      normalizedRows = parsed.rows.map((row) => {
        const obj = {};
        parsed.headers.forEach((header, i) => {
          obj[header] = row[i];
        });
        return importService.normalizeRow(obj);
      });
    } else if (Array.isArray(req.body?.rows) && req.body.rows.length > 0) {
      detectedTitle = req.body.title || 'Bulk Curriculum Import';
      normalizedRows = req.body.rows.map((obj) => importService.normalizeRow(obj || {}));
    } else {
      return res.status(400).json({ success: false, message: 'No file or rows provided' });
    }

    // Validate each row - validateRow sets lessonOrder on the row
    const allErrors = [];
    const allWarnings = [];
    normalizedRows.forEach((row, idx) => {
      const validation = importService.validateRow(row, idx + 2);
      allErrors.push(...validation.errors);
      allWarnings.push(...validation.warnings);
    });

    // Check for duplicate orders (uses lessonOrder set by validateRow)
    const duplicateValidation = importService.validateDuplicateOrders(normalizedRows);
    allErrors.push(...duplicateValidation.errors);

    if (allErrors.length > 0) {
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors: allErrors,
        warnings: allWarnings,
      });
    }

    // Execute import using validated rows (which now have lessonOrder set)
    const result = await importService.executeImport(normalizedRows, userId);

    if (!result.success) {
      return res.status(400).json({
        success: false,
        message: result.errors?.[0] || 'Curriculum import failed',
        errors: result.errors,
        warnings: allWarnings,
      });
    }

    res.json({
      success: true,
      message: 'Curriculum imported successfully',
      detectedTitle,
      stats: result.stats,
      chains: result.chains,
      warnings: allWarnings,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Preview import without making changes
 */
exports.previewImport = async (req, res, next) => {
  try {
    const models = getModels();
    const userId = req.userId;
    const importService = new ExcelImportService(models);

    let headers = [];
    let rawRows = [];
    let detectedTitle = '';
    let normalizedRows = [];

    if (req.file) {
      const fileBuffer = req.file.buffer;
      const filename = req.file.originalname;
      const parsed = await importService.parseFile(fileBuffer, filename);
      headers = parsed.headers;
      rawRows = parsed.rows;
      detectedTitle = parsed.detectedTitle;

      if (rawRows.length === 0) {
        return res.status(400).json({ success: false, message: 'No data rows found in file' });
      }

      normalizedRows = rawRows.map((row) => {
        const obj = {};
        headers.forEach((header, i) => {
          obj[header] = row[i];
        });
        return importService.normalizeRow(obj);
      });
    } else if (Array.isArray(req.body?.rows) && req.body.rows.length > 0) {
      rawRows = req.body.rows;
      headers = Object.keys(rawRows[0] || {});
      detectedTitle = req.body.title || 'Bulk Curriculum Import';
      normalizedRows = rawRows.map((obj) => importService.normalizeRow(obj || {}));
    } else {
      return res.status(400).json({ success: false, message: 'No file or rows provided' });
    }

    // Validate
    const allErrors = [];
    const allWarnings = [];
    normalizedRows.forEach((row, idx) => {
      const validation = importService.validateRow(row, idx + 2);
      allErrors.push(...validation.errors);
      allWarnings.push(...validation.warnings);
    });

    const duplicateValidation = importService.validateDuplicateOrders(normalizedRows);
    allErrors.push(...duplicateValidation.errors);

    // Generate preview
    const preview = await importService.generatePreview(normalizedRows, userId);

    res.json({
      success: true,
      detectedTitle,
      headers,
      rowCount: rawRows.length,
      preview,
      validation: {
        valid: allErrors.length === 0,
        errors: allErrors,
        warnings: allWarnings,
      },
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Get import template (Excel file with headers)
 */
exports.getImportTemplate = async (req, res, next) => {
  try {
    const templateHeaders = [
      'Category',
      'CategoryDescription',
      'CategoryColor',
      'CategoryIcon',
      'Goal',
      'GoalDescription',
      'GoalTargetDate',
      'GoalProgress',
      'GoalStatus',
      'Plan',
      'PlanDescription',
      'PlanStartDate',
      'PlanEndDate',
      'PlanStatus',
      'Section',
      'SectionDescription',
      'SectionOrder',
      'Subsection',
      'SubsectionDescription',
      'SubsectionOrder',
      'Topic',
      'TopicDescription',
      'TopicOrder',
      'Subtopic',
      'SubtopicDescription',
      'SubtopicOrder',
      'Lesson Title',
      'Lesson Order',
      'Lesson Type',
      'Lesson Content',
      'Lesson Tags',
    ];

    // Sample data (all 31 columns aligned, showcasing multi-section, multi-topic, and lesson types)
    const sampleData = [
      [
        'Semiconductor Study',
        'Semiconductor physics, devices, and chip manufacturing',
        '#1769FF',
        'Code',
        'Master Semiconductor Fundamentals',
        'Build end-to-end mastery from atomic structure to CMOS fabrication',
        '2027-03-31',
        0,
        'in-progress',
        'Semiconductor Engineering Roadmap',
        'Structured curriculum covering devices, transistors, and fabrication',
        '2027-01-01',
        '2027-03-31',
        'in-progress',
        'Fundamentals',
        'Atomic bonding, energy bands, and carrier physics',
        1,
        'Electronic Devices',
        'PN junctions, diodes, and rectifiers',
        1,
        'PN Junction Diode',
        'Physics and I-V characteristics of PN junctions',
        1,
        'Junction Formation',
        'Diffusion, drift, and built-in potential',
        1,
        'What Is a PN Junction?',
        1,
        'lesson',
        'A PN junction is formed by joining p-type and n-type semiconductors. Carrier diffusion creates a depletion region with a built-in electric field.',
        'semiconductor,diode,pn-junction',
      ],
      [
        'Semiconductor Study',
        'Semiconductor physics, devices, and chip manufacturing',
        '#1769FF',
        'Code',
        'Master Semiconductor Fundamentals',
        'Build end-to-end mastery from atomic structure to CMOS fabrication',
        '2027-03-31',
        0,
        'in-progress',
        'Semiconductor Engineering Roadmap',
        'Structured curriculum covering devices, transistors, and fabrication',
        '2027-01-01',
        '2027-03-31',
        'in-progress',
        'Fundamentals',
        'Atomic bonding, energy bands, and carrier physics',
        1,
        'Electronic Devices',
        'PN junctions, diodes, and rectifiers',
        1,
        'PN Junction Diode',
        'Physics and I-V characteristics of PN junctions',
        1,
        'Junction Formation',
        'Diffusion, drift, and built-in potential',
        1,
        'Depletion Region & Built-in Potential',
        2,
        'lesson',
        'Under zero bias, drift and diffusion currents balance. The depletion width widens under reverse bias and narrows under forward bias.',
        'semiconductor,diode,depletion',
      ],
      [
        'Semiconductor Study',
        '',
        '',
        '',
        'Master Semiconductor Fundamentals',
        '',
        '',
        '',
        '',
        'Semiconductor Engineering Roadmap',
        '',
        '',
        '',
        '',
        'Fundamentals',
        '',
        1,
        'Electronic Devices',
        '',
        1,
        'PN Junction Diode',
        '',
        1,
        'Biasing & Applications',
        'Forward bias, reverse bias, and rectification',
        2,
        'Forward & Reverse Biasing',
        1,
        'lesson',
        'Forward bias (~0.7 V for silicon) allows exponential current flow; reverse bias blocks current except tiny saturation leakage until breakdown.',
        'semiconductor,diode,biasing',
      ],
      [
        'Semiconductor Study',
        '',
        '',
        '',
        'Master Semiconductor Fundamentals',
        '',
        '',
        '',
        '',
        'Semiconductor Engineering Roadmap',
        '',
        '',
        '',
        '',
        'Fundamentals',
        '',
        1,
        'Electronic Devices',
        '',
        1,
        'PN Junction Diode',
        '',
        1,
        'Biasing & Applications',
        'Forward bias, reverse bias, and rectification',
        2,
        'Practice: Diode Rectifier Circuit',
        2,
        'exercise',
        'Given a 5 V AC peak input and 0.7 V silicon diode drop, calculate the peak output voltage across a load resistor. Answer: 4.3 V.',
        'semiconductor,diode,practice',
      ],
      [
        'Semiconductor Study',
        '',
        '',
        '',
        'Master Semiconductor Fundamentals',
        '',
        '',
        '',
        '',
        'Semiconductor Engineering Roadmap',
        '',
        '',
        '',
        '',
        'Transistors & CMOS',
        'BJT, MOSFET, and CMOS digital logic',
        2,
        'MOSFET Devices',
        'Enhancement MOSFET operation and scaling',
        1,
        'MOSFET Fundamentals',
        'Gate-oxide control and threshold voltage',
        1,
        'Channel Inversion',
        'Gate voltage and inversion layer formation',
        1,
        'NMOS & PMOS Operation',
        1,
        'lesson',
        'An NMOS turns on when Vgs > Vth forming an n-channel; a PMOS turns on when Vsg > |Vth| forming a p-channel.',
        'semiconductor,mosfet,cmos',
      ],
      [
        'Semiconductor Study',
        '',
        '',
        '',
        'Master Semiconductor Fundamentals',
        '',
        '',
        '',
        '',
        'Semiconductor Engineering Roadmap',
        '',
        '',
        '',
        '',
        'Transistors & CMOS',
        'BJT, MOSFET, and CMOS digital logic',
        2,
        'MOSFET Devices',
        'Enhancement MOSFET operation and scaling',
        1,
        'MOSFET Fundamentals',
        'Gate-oxide control and threshold voltage',
        1,
        'Channel Inversion',
        'Gate voltage and inversion layer formation',
        1,
        'Revision: Diode vs MOSFET Summary',
        2,
        'revision',
        'Review key differences: two-terminal PN diode conduction vs three/four-terminal voltage-controlled MOSFET channel switching.',
        'semiconductor,revision',
      ],
    ];

    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Curriculum', {
      views: [{ state: 'frozen', xSplit: 0, ySplit: 1 }],
    });

    const headerRow = worksheet.addRow(templateHeaders);
    headerRow.height = 28;
    headerRow.eachCell((cell) => {
      cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } };
      cell.alignment = { vertical: 'middle', horizontal: 'left' };
      cell.border = { bottom: { style: 'medium', color: { argb: 'FF1E3A8A' } } };
    });

    sampleData.forEach((rowArr, idx) => {
      const dataRow = worksheet.addRow(rowArr);
      dataRow.height = 22;
      dataRow.eachCell({ includeEmpty: true }, (cell) => {
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: false };
        if (idx % 2 === 1) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
        }
      });
    });

    worksheet.columns = templateHeaders.map((h) => ({
      width: h === 'Lesson Content' ? 48 : Math.min(Math.max(String(h).length + 6, 16), 34),
    }));

    // Add Instructions sheet for clear column reference
    const guideSheet = workbook.addWorksheet('Instructions', {
      views: [{ state: 'frozen', xSplit: 0, ySplit: 1 }],
    });
    const guideHeader = guideSheet.addRow(['Column', 'Required', 'Allowed Values / Format', 'Notes']);
    guideHeader.height = 26;
    guideHeader.eachCell((cell) => {
      cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF0F766E' } };
      cell.alignment = { vertical: 'middle', horizontal: 'left' };
    });

    const guideRows = [
      ['Category', 'Recommended', 'Text (e.g., Semiconductor Study)', 'Carries forward from previous row if left blank'],
      ['CategoryColor / CategoryIcon', 'Optional', 'Hex #RRGGBB / Lucide icon (Code, Tag, BookOpen)', 'Defaults to #1769FF and Tag'],
      ['Goal / GoalTargetDate', 'Recommended', 'Text / YYYY-MM-DD', 'GoalTargetDate defaults to today if omitted'],
      ['GoalProgress / GoalStatus', 'Optional', '0-100 / in-progress, completed, behind', 'Defaults to 0 and in-progress'],
      ['Plan / PlanStartDate / PlanEndDate', 'Recommended', 'Text / YYYY-MM-DD', 'Required if Section is specified'],
      ['PlanStatus', 'Optional', 'in-progress, completed, archived, draft', 'Defaults to in-progress'],
      ['Section / Subsection / Topic / Subtopic', 'Recommended', 'Text + numeric *Order (1, 2, ...)', 'Hierarchy auto-created and deduplicated per user'],
      ['Lesson Title', 'Required', 'Text', 'Required on every row'],
      ['Lesson Order', 'Optional', 'Positive integer (1, 2, 3...)', 'Unique per Subtopic; auto-incremented if omitted'],
      ['Lesson Type', 'Optional', 'lesson, exercise, revision, video, reading', 'Defaults to lesson'],
      ['Lesson Content / Lesson Tags', 'Optional', 'Markdown/text / comma-separated tags', 'Stored on the KnowledgeItem lesson'],
    ];
    guideRows.forEach((r, idx) => {
      const row = guideSheet.addRow(r);
      row.height = 22;
      if (idx % 2 === 1) {
        row.eachCell({ includeEmpty: true }, (c) => {
          c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
        });
      }
    });
    guideSheet.columns = [{ width: 32 }, { width: 16 }, { width: 42 }, { width: 48 }];

    const buffer = await workbook.xlsx.writeBuffer();

    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename="curriculum-import-template.xlsx"');
    res.send(buffer);
  } catch (error) {
    next(error);
  }
};

/**
 * Rebuild lesson chains for a plan/section/topic/subtopic
 */
exports.rebuildChains = async (req, res, next) => {
  try {
    const models = getModels();
    const LessonChainService = require('../services/lessonChainService');
    const chainService = new LessonChainService(models);

    const { planId, sectionId, subsectionId, topicId, subtopicId } = req.body;
    const userId = req.userId;

    let subtopicIds = [];

    if (subtopicId) {
      subtopicIds = [subtopicId];
    } else if (topicId) {
      const subtopics = await models.Subtopic.findAll({
        where: { topicId, userId: userId || null },
        attributes: ['id'],
      });
      subtopicIds = subtopics.map(s => s.id);
    } else if (subsectionId) {
      const topics = await models.Topic.findAll({
        where: { subsectionId, userId: userId || null },
        attributes: ['id'],
        include: [{
          model: models.Subtopic,
          as: 'subtopics',
          attributes: ['id'],
        }],
      });
      subtopicIds = topics.flatMap(t => t.subtopics.map(s => s.id));
    } else if (sectionId) {
      const subsections = await models.Subsection.findAll({
        where: { sectionId, userId: userId || null },
        attributes: ['id'],
        include: [{
          model: models.Topic,
          as: 'topics',
          attributes: ['id'],
          include: [{
            model: models.Subtopic,
            as: 'subtopics',
            attributes: ['id'],
          }],
        }],
      });
      subtopicIds = subsections.flatMap(ss =>
        ss.topics.flatMap(t => t.subtopics.map(s => s.id))
      );
    } else if (planId) {
      const sections = await models.Section.findAll({
        where: { planId, userId: userId || null },
        attributes: ['id'],
        include: [{
          model: models.Subsection,
          as: 'subsections',
          attributes: ['id'],
          include: [{
            model: models.Topic,
            as: 'topics',
            attributes: ['id'],
            include: [{
              model: models.Subtopic,
              as: 'subtopics',
              attributes: ['id'],
            }],
          }],
        }],
      });
      subtopicIds = sections.flatMap(s =>
        s.subsections.flatMap(ss =>
          ss.topics.flatMap(t => t.subtopics.map(st => st.id))
        )
      );
    } else {
      return res.status(400).json({
        success: false,
        message: 'At least one of: planId, sectionId, subsectionId, topicId, subtopicId is required',
      });
    }

    const results = [];
    for (const sid of subtopicIds) {
      const result = await chainService.rebuildChain({ subtopicId: sid, userId });
      results.push({ subtopicId: sid, ...result });
    }

    res.json({
      success: true,
      message: `Rebuilt chains for ${results.length} subtopics`,
      results,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * Validate chain integrity
 */
exports.validateChains = async (req, res, next) => {
  try {
    const models = getModels();
    const LessonChainService = require('../services/lessonChainService');
    const chainService = new LessonChainService(models);

    const { subtopicId } = req.query;
    const userId = req.userId;

    if (!subtopicId) {
      return res.status(400).json({ success: false, message: 'subtopicId is required' });
    }

    const validation = await chainService.validateChain({ subtopicId, userId });
    res.json({ success: true, data: validation });
  } catch (error) {
    next(error);
  }
};

/**
 * Repair chain integrity
 */
exports.repairChains = async (req, res, next) => {
  try {
    const models = getModels();
    const LessonChainService = require('../services/lessonChainService');
    const chainService = new LessonChainService(models);

    const { subtopicId } = req.body;
    const userId = req.userId;

    if (!subtopicId) {
      return res.status(400).json({ success: false, message: 'subtopicId is required' });
    }

    const result = await chainService.repairChain({ subtopicId, userId });
    res.json({ success: true, message: 'Chain repaired', data: result });
  } catch (error) {
    next(error);
  }
};