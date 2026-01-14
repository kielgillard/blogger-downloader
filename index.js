#!/usr/bin/env node

import yargs from 'yargs';
import { hideBin } from 'yargs/helpers';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import TurndownService from 'turndown';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EDWARD_FESER_BLOG_ID = '8954608646904080796';
const OUTPUT_FOLDER = 'Output';

// Configure Turndown to preserve quotes, links, and headings
const turndownService = new TurndownService({
  headingStyle: 'atx',
  codeBlockStyle: 'fenced',
  bulletListMarker: '-',
  emDelimiter: '*',
  strongDelimiter: '**',
});

// Add custom rules to preserve blockquotes and other elements
turndownService.addRule('blockquote', {
  filter: 'blockquote',
  replacement: (content) => {
    return '> ' + content.split('\n').join('\n> ') + '\n';
  }
});

/**
 * Parse command line arguments
 */
function parseArgs() {
  const argv = yargs(hideBin(process.argv))
    .option('key', {
      alias: 'k',
      type: 'string',
      demandOption: true,
      describe: 'Blogger API key'
    })
    .option('blogId', {
      alias: 'b',
      type: 'string',
      default: EDWARD_FESER_BLOG_ID,
      describe: 'Blog ID (defaults to Edward Feser\'s blog)'
    })
    .help()
    .alias('help', 'h')
    .argv;

  return { apiKey: argv.key, blogId: argv.blogId };
}

/**
 * Delete Output folder if it exists, then create it
 */
async function setupOutputFolder() {
  const outputPath = path.join(process.cwd(), OUTPUT_FOLDER);
  
  try {
    // Check if folder exists
    await fs.access(outputPath);
    // Delete if exists
    await fs.rm(outputPath, { recursive: true, force: true });
    console.log(`Deleted existing ${OUTPUT_FOLDER} folder`);
  } catch (error) {
    // Folder doesn't exist, which is fine
  }
  
  // Create fresh folder
  await fs.mkdir(outputPath, { recursive: true });
  console.log(`Created ${OUTPUT_FOLDER} folder`);
}

/**
 * Fetch posts from Blogger API with pagination support
 */
async function fetchPosts(apiKey, blogId, pageToken = null) {
  const apiBaseUrl = `https://www.googleapis.com/blogger/v3/blogs/${blogId}/posts`;
  const url = new URL(apiBaseUrl);
  url.searchParams.set('key', apiKey);
  url.searchParams.set('maxResults', '300');
  
  if (pageToken) {
    url.searchParams.set('pageToken', pageToken);
  }
  
  const response = await fetch(url.toString());
  
  if (!response.ok) {
    throw new Error(`API request failed: ${response.status} ${response.statusText}`);
  }
  
  return await response.json();
}

/**
 * Extract year and month from ISO8601 timestamp
 * Returns format: YYYY-MM
 */
function getYearMonth(timestamp) {
  const date = new Date(timestamp);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

/**
 * Extract zero-padded day from ISO8601 timestamp
 * Returns format: DD (01-31)
 */
function getZeroPaddedDay(timestamp) {
  const date = new Date(timestamp);
  return String(date.getDate()).padStart(2, '0');
}

/**
 * Extract filename from URL
 * Example: https://edwardfeser.blogspot.com/2026/01/church-history-does-not-support-trumps.html
 * Returns: church-history-does-not-support-trumps
 */
function extractFilenameFromUrl(url) {
  const urlObj = new URL(url);
  const pathParts = urlObj.pathname.split('/').filter(part => part);
  const lastPart = pathParts[pathParts.length - 1];
  // Remove .html extension if present
  return lastPart.replace(/\.html$/, '');
}

/**
 * Convert HTML to markdown
 * Returns { success: boolean, content: string, error?: string }
 */
function convertHtmlToMarkdown(html) {
  try {
    const markdown = turndownService.turndown(html);
    return { success: true, content: markdown };
  } catch (error) {
    return { success: false, content: html, error: error.message };
  }
}

/**
 * Ensure year/month folder exists in Output directory
 */
async function ensureYearMonthFolder(yearMonth) {
  const outputPath = path.join(process.cwd(), OUTPUT_FOLDER);
  const yearMonthPath = path.join(outputPath, yearMonth);
  await fs.mkdir(yearMonthPath, { recursive: true });
  return yearMonthPath;
}

/**
 * Process a single post
 */
async function processPost(post, outputBasePath) {
  try {
    // Extract published date and create year/month folder
    const yearMonth = getYearMonth(post.published);
    const yearMonthPath = await ensureYearMonthFolder(yearMonth);
    
    // Extract filename from URL
    const baseFilename = extractFilenameFromUrl(post.url);
    
    // Get zero-padded day and prepend to filename
    const day = getZeroPaddedDay(post.published);
    const filename = `${day}-${baseFilename}`;
    
    // Convert HTML to markdown
    const conversion = convertHtmlToMarkdown(post.content);
    
    let filePath;
    if (conversion.success) {
      // Write markdown file
      filePath = path.join(yearMonthPath, `${filename}.md`);
      await fs.writeFile(filePath, conversion.content, 'utf8');
    } else {
      // Write HTML file and log error
      filePath = path.join(yearMonthPath, `${filename}.html`);
      await fs.writeFile(filePath, conversion.content, 'utf8');
      console.log(`Error converting HTML to markdown, saved as HTML: ${filePath}`);
    }
    
    return { success: true, filePath };
  } catch (error) {
    console.error(`Error processing post ${post.id}: ${error.message}`);
    return { success: false, error: error.message };
  }
}

/**
 * Main function to fetch and process all posts
 */
async function main() {
  try {
    // Parse arguments from command line
    const { apiKey, blogId } = parseArgs();
    
    console.log('Starting resef tool...');
    console.log(`Using blog ID: ${blogId}`);
    console.log('Setting up output folder...');
    await setupOutputFolder();
    
    let pageToken = null;
    let totalProcessed = 0;
    let pageNumber = 1;
    
    do {
      console.log(`\nFetching page ${pageNumber}...`);
      const response = await fetchPosts(apiKey, blogId, pageToken);
      
      const posts = response.items || [];
      const totalItems = posts.length;
      
      if (totalItems === 0) {
        console.log('No posts found in this page.');
        break;
      }
      
      console.log(`Processing ${totalItems} post(s) from page ${pageNumber}...`);
      
      // Process each post
      for (let i = 0; i < posts.length; i++) {
        const post = posts[i];
        totalProcessed++;
        console.log(`Processing post ${totalProcessed}: ${post.title || post.id}...`);
        
        await processPost(post, OUTPUT_FOLDER);
      }
      
      // Check for next page
      pageToken = response.nextPageToken || null;
      
      if (pageToken) {
        console.log(`Found nextPageToken, continuing to next page...`);
        pageNumber++;
      } else {
        console.log('No more pages to fetch.');
      }
      
    } while (pageToken);
    
    console.log(`\n✓ Completed! Processed ${totalProcessed} post(s) total.`);
    console.log(`Posts saved in ${OUTPUT_FOLDER} folder.`);
    
  } catch (error) {
    console.error(`\n✗ Error: ${error.message}`);
    process.exit(1);
  }
}

// Run main function
main();
