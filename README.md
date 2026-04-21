# Master's Study Manager - Project README

## 📋 Project Overview

**Master's Study Manager** is an AI-powered web application designed specifically for master's degree students to manage their entire semester workload, track study progress, and stay motivated through visual progress indicators. The app helps students avoid end-of-semester panic by distributing workload evenly across the 22-week semester.

---

## 🎯 Project Goals

### Primary Objective
Build a comprehensive study management system that allows master's students to:
- Upload course syllabus PDFs and automatically extract chapters/modules
- Track study progress across multiple subjects (3, 5, or 8 subjects per semester)
- Visualize progress through graphs and GitHub-style calendar heatmaps
- Receive AI-powered study assistance through subject-specific chat companions
- Get alternate-day check-in reminders to log progress
- See milestone tracking for assignments, midterms, and final exams

### Core Problem Being Solved
Master's students often struggle with:
- Managing heavy subject loads across multiple courses
- Losing track of what needs to be studied when
- Last-minute cramming before exams
- Lack of motivation due to invisible progress
- No clear system to track revision schedules

This app makes the invisible workload **visible and manageable**.

---

## 🏗️ Technical Architecture

### Current Architecture Decision
**Hybrid Cloud Architecture** - Client-side PDF processing + Backend API for Gemini integration

```
Frontend (Browser)                 Backend (Vercel)           External APIs
     |                                  |                          |
     |---(1) Upload PDF)--------------->|                          |
     |                                  |                          |
     |    PDF.js extracts text          |                          |
     |    (happens in browser)          |                          |
     |                                  |                          |
     |---(2) Send text)---------------->|                          |
     |                                  |                          |
     |                                  |---(3) Analyze)---------->|
     |                                  |        Gemini API        |
     |                                  |<--(4) Chapters)----------|
     |                                  |                          |
     |<--(5) Return structured data)----|                          |
     |                                  |                          |
     |    Display chapters for review   |                          |
```

### Technology Stack

**Frontend:**
- Single-page HTML application
- Vanilla JavaScript (no frameworks - keeps it lightweight)
- CSS with dark/light theme support
- PDF.js library for client-side PDF text extraction
- Local storage for data persistence

**Backend Options Evaluated:**

| Option | Status | Pros | Cons | Decision |
|--------|--------|------|------|----------|
| **Google Cloud Functions** | Considered | Best Gemini integration, robust | Requires ₹2 billing verification | ❌ Rejected due to billing requirement |
| **Cloudflare Workers** | Considered | Fast edge network, 100% free | Limited PDF processing (128MB memory, 10ms CPU on free tier) | ⚠️ May struggle with large PDFs |
| **Vercel Serverless** | **RECOMMENDED** | Easy deployment, no credit card, generous free tier | - | ✅ **Best choice** |
| **Client-Side Only** | Fallback | Zero setup, fastest, most private | User must provide own API key | ✅ Also viable |

**Current Recommendation:** Vercel Serverless Functions for backend

**APIs & Services:**
- Google Gemini API (gemini-1.5-flash model) for:
  - PDF syllabus analysis and chapter extraction
  - Subject-specific AI chat companions
  - Smart study suggestions
- Free tier: Generous limits suitable for student use

---

## 🎨 Features Specification

### ✅ Phase 1: Onboarding & Setup (DESIGNED)

**Screen 1: Semester Configuration**
- Input: Semester name, start date, end date
- Auto-calculate: 22-week duration display
- Subject selection: Choose 3, 5, or 8 subjects

**Screen 2: Subject Entry** (Per subject)
- Subject name and code
- Upload syllabus PDF **OR** manual chapter entry
- Set weekly study hours allocation per subject
- Define milestones:
  - Assignment deadlines
  - Midterm exam date
  - Final exam date
  - Custom milestones

**Screen 3: AI-Powered Chapter Extraction**
- Upload PDF → Extract text with PDF.js
- Send text to Gemini API
- AI returns:
  - Chapter numbers and names
  - Estimated study hours per chapter (AI-suggested)
  - Prerequisites (AI-inferred: e.g., "Chapter 5 requires Chapter 2")
  - Main topics per chapter
- User reviews and edits extracted data
- Confirm and save

**Screen 4: Manual Chapter Entry** (Fallback)
- Quick paste: Copy Table of Contents from PDF
- App parses common formats
- OR individual chapter entry with form
- For each chapter:
  - Name
  - Estimated hours
  - Priority level (High/Medium/Low)
  - Prerequisites

### ✅ Phase 2: Dashboard (DESIGNED)

**Semester Overview Section:**
- Large progress bar showing overall completion (0-100%)
- Color-coded: 0-30% red, 31-69% amber, 70-100% green
- Display: "X of Y modules completed across Z subjects"

**Key Metrics Display:**
- Days remaining until semester end
  - Visual urgency: <14 days = red, <30 days = amber, >30 = green
- Total modules remaining
- Total study hours remaining (sum of incomplete modules)
- Current study streak (consecutive days)

**Subject Cards Grid:**
Each subject shows:
- Subject name with assigned color indicator
- Progress bar (completed/total modules)
- Percentage completion
- Status badge: 🔴 Behind / 🟡 On Track / 🟢 Ahead
- Next scheduled study session or milestone
- Quick action: "Mark Next Module Done" button
- Click to expand and view all modules

### ✅ Phase 3: Weekly Planner (DESIGNED)

**7-Day Calendar Grid:**
- Monday through Sunday columns
- Each day shows:
  - Scheduled modules for that day (color-coded by subject)
  - Type: First Study / Revision 1 / Revision 2
  - Estimated hours
- Overload warning: Flag if >3 modules scheduled in one day (user-configurable threshold)
- Current day highlighted

**Study Distribution:**
- App auto-distributes modules across weeks based on:
  - Hours per week allocated per subject
  - Module estimated hours
  - Milestone deadlines
- User can drag-and-drop to reschedule

### ✅ Phase 4: Progress Visualization (DESIGNED)

**Tab 1: Line Graph**
- X-axis: Week 1 through Week 22
- Y-axis: Percentage completion (0-100%)
- One line per subject (color-coded)
- Milestone markers (vertical lines for exams/assignments)

**Tab 2: GitHub-Style Calendar Heatmap**
- Each day is a square
- Color intensity shows study activity:
  - Dark green: Heavy study day
  - Light green: Normal study
  - Gray: No study
  - Red: Milestone deadline
- Click any day to see details of what was studied
- Display stats:
  - Current streak
  - Longest streak
  - Overall study rate percentage

### ✅ Phase 5: Chapter Tracking System (DESIGNED)

**4-State Progress Model:**
1. **Not Started** (Gray circle ⚪)
   - Default state for new chapters
   
2. **Studied** (Blue circle 🔵)
   - First-time study completed
   - Triggers auto-reminder for Revision 1 after 3 days
   
3. **Revised** (Orange circle 🟠)
   - At least one revision completed
   - Can be marked multiple times
   - Triggers Revision 2 reminder after 7 days
   
4. **Mastered** (Green checkmark ✅)
   - Fully confident, ready for exam
   - Counts toward overall completion percentage

**Module Detail Modal:**
- Click any module to open detail view
- Edit fields:
  - Estimated hours
  - Priority level
  - First study date
  - Revision 1 date
  - Revision 2 date (optional)
  - Personal notes (free text)
- Status update buttons
- Delete module option (with confirmation)

### ✅ Phase 6: Alternate-Day Check-In System (DESIGNED)

**Active Pop-up Modal:**
- Triggers automatically when user opens app after 2+ days
- Cannot be permanently dismissed (encourages tracking)
- Shows all subjects and their modules
- For each module, option to mark:
  - Not Started → Studied → Revised → Mastered
- Optional: Log total hours studied
- Optional: Add quick note
- Countdown to next check-in displayed

**Check-in Features:**
- Updates study streak counter
- Triggers milestone celebration if percentage reaches 25%, 50%, 75%, 100%
- Confetti animation for milestones
- Toast notifications for achievements

### ✅ Phase 7: AI Chat Companion (DESIGNED)

**Tab-Based Interface:**
- Separate chat tab for each subject
- Context-aware AI (knows your chapters, progress, deadlines)

**AI Capabilities:**
- Answer subject-specific questions
- Explain concepts from chapters
- Quiz the student on topics
- Suggest study strategies
- Provide motivation

**Chat Features:**
- Conversation history persists per subject
- Quick action buttons: "Explain Chapter X", "Quiz Me", "Study Tips"
- AI references specific chapters user has/hasn't studied

### ⏳ Phase 8: Additional Features (PLANNED)

**Milestone Management:**
- Add/edit/delete milestones
- Color-coded deadline proximity warnings
- Integration with weekly planner

**Data Management:**
- Export entire semester data as JSON (backup)
- Import previously exported data
- Switch between multiple semesters
- Archive completed semesters (read-only)

**Settings:**
- Toggle dark/light theme
- Adjust check-in frequency (default: 2 days)
- Set modules-per-day threshold (default: 3)
- Notification preferences

---

## 🎨 Design System

### Color Palette

**Dark Mode (Default):**
```css
--bg-primary: #0f0f0f
--bg-secondary: #1a1a1a
--bg-tertiary: #242424
--text-primary: #f0f0f0
--text-secondary: #b0b0b0
--accent-primary: #6366f1 (indigo)
```

**Light Mode:**
```css
--bg-primary: #ffffff
--bg-secondary: #f8f9fa
--bg-tertiary: #e9ecef
--text-primary: #1a1a1a
--text-secondary: #4a4a4a
```

**Subject Colors (Auto-assigned, bright and distinct):**
- Subject 1: Electric Blue `#3b82f6`
- Subject 2: Vibrant Purple `#8b5cf6`
- Subject 3: Emerald Green `#10b981`
- Subject 4: Coral Red `#ef4444`
- Subject 5: Sunny Orange `#f59e0b`
- Subject 6: Hot Pink `#ec4899`
- Subject 7: Cyan `#06b6d4`
- Subject 8: Lime Green `#84cc16`

### UI Principles
- **Generous white space** - avoid cluttered interfaces
- **Card-based layouts** - each subject/module is a distinct card
- **Smooth animations** - 300ms transitions, ease-in-out
- **Mobile-first responsive** - works on 320px to 1920px+ screens
- **Clear visual hierarchy** - important info is larger and bolder

---

## 📊 Data Structure

### LocalStorage Schema

```javascript
{
  "userSettings": {
    "apiKey": "GEMINI_API_KEY_HERE",
    "theme": "dark",
    "checkInFrequency": 2,
    "maxModulesPerDay": 3
  },
  "semesters": {
    "sem_2025_spring": {
      "id": "sem_2025_spring",
      "name": "Spring 2025 - Year 1",
      "startDate": "2025-01-15",
      "endDate": "2025-06-15",
      "subjects": {
        "sub_ml": {
          "id": "sub_ml",
          "name": "Machine Learning",
          "code": "CS501",
          "color": "#3b82f6",
          "hoursPerWeek": 10,
          "milestones": [
            {
              "id": "milestone_1",
              "name": "Assignment 1",
              "date": "2025-02-15",
              "type": "assignment"
            },
            {
              "id": "milestone_2",
              "name": "Midterm Exam",
              "date": "2025-03-30",
              "type": "exam"
            }
          ],
          "chapters": {
            "ch_1": {
              "id": "ch_1",
              "number": "1",
              "name": "Introduction to Machine Learning",
              "estimatedHours": 8,
              "prerequisites": [],
              "topics": ["History", "Applications", "Types of Learning"],
              "priority": "high",
              "status": "mastered",
              "firstStudyDate": "2025-01-20",
              "revision1Date": "2025-01-27",
              "revision2Date": "2025-02-05",
              "notes": "Focus on supervised vs unsupervised distinction",
              "studyLog": [
                {
                  "date": "2025-01-20T14:30:00Z",
                  "action": "studied",
                  "hours": 4
                },
                {
                  "date": "2025-01-27T10:00:00Z",
                  "action": "revised",
                  "hours": 2
                },
                {
                  "date": "2025-02-05T16:00:00Z",
                  "action": "mastered"
                }
              ]
            }
          },
          "chatHistory": [
            {
              "role": "user",
              "content": "Explain the difference between supervised and unsupervised learning",
              "timestamp": "2025-01-20T15:00:00Z"
            },
            {
              "role": "assistant",
              "content": "Supervised learning uses labeled data where the correct output is known...",
              "timestamp": "2025-01-20T15:00:05Z"
            }
          ]
        }
      },
      "checkIns": [
        {
          "date": "2025-01-20",
          "chaptersUpdated": ["ch_1", "ch_5"],
          "totalHours": 6,
          "notes": "Good progress on ML fundamentals"
        }
      ],
      "streak": 12,
      "lastCheckInDate": "2025-02-10"
    }
  },
  "currentSemesterId": "sem_2025_spring"
}
```

---

## 🚧 Current Status

### ✅ Completed
1. **Full design specification** - All screens, flows, and features documented
2. **Architecture decision** - Vercel backend chosen
3. **Data model designed** - Complete localStorage schema
4. **UI/UX mockups** - Wireframes and flow diagrams created
5. **Technology stack selected** - HTML/CSS/JS + PDF.js + Gemini API

### 🔨 In Progress
1. **PDF extraction testing** - Encountered "Failed to fetch" CORS errors
   - Issue: Direct Gemini API calls blocked when opening HTML as `file://`
   - Solution: Need to run via local server (`http://localhost`)
   - Status: Debugging and testing workarounds

### ⏳ Not Started
1. **Frontend implementation** - Build the actual HTML/CSS/JS app
2. **Backend deployment** - Set up Vercel serverless functions
3. **Integration testing** - PDF upload → extraction → display flow
4. **Mobile responsiveness** - Test and fix on small screens
5. **User testing** - Get feedback from actual master's students

---

## 🐛 Known Issues & Blockers

### Issue #1: CORS "Failed to fetch" Error
**Description:** 
When testing PDF extraction, Gemini API calls fail with "Failed to fetch" error. Console shows multiple model attempts all failing.

**Root Cause:**
Browser security (CORS policy) blocks API calls when HTML file is opened directly via `file://` protocol.

**Solutions Being Tested:**
1. Run via local Python server: `python3 -m http.server 8000`
2. Use browser CORS extension temporarily for development
3. Deploy to actual hosting (Vercel) where CORS is handled properly

**Status:** Awaiting test results from user

### Issue #2: Gemini API Response Format
**Description:**
Need to ensure Gemini consistently returns valid JSON for chapter extraction.

**Mitigation:**
- Explicit prompt engineering with JSON format examples
- Regex extraction of JSON from response
- Error handling for malformed responses

**Status:** Design complete, needs implementation

---

## 📁 Project Structure

```
master-study-manager/
│
├── README.md                          # This file
├── ARCHITECTURE.md                    # Detailed technical architecture
├── DESIGN_SPEC.md                     # Complete UI/UX specification
│
├── frontend/
│   ├── index.html                     # Main app (single-page)
│   ├── styles/
│   │   ├── variables.css              # CSS custom properties
│   │   ├── layout.css                 # Grid and flexbox layouts
│   │   ├── components.css             # Reusable UI components
│   │   └── themes.css                 # Dark/light theme styles
│   ├── scripts/
│   │   ├── app.js                     # Main application logic
│   │   ├── data-manager.js            # localStorage CRUD operations
│   │   ├── pdf-extractor.js           # PDF.js integration
│   │   ├── gemini-api.js              # Gemini API wrapper
│   │   ├── ui-renderer.js             # DOM manipulation
│   │   └── utils.js                   # Helper functions
│   └── assets/
│       └── icons/                     # SVG icons (if needed)
│
├── backend/                           # Vercel serverless functions
│   ├── api/
│   │   ├── parse-pdf.js               # PDF processing endpoint
│   │   └── chat.js                    # AI chat endpoint (future)
│   ├── package.json
│   └── vercel.json                    # Vercel configuration
│
├── docs/
│   ├── SETUP.md                       # Setup and deployment guide
│   ├── API_REFERENCE.md               # Backend API documentation
│   └── USER_GUIDE.md                  # End-user manual
│
└── tests/
    ├── pdf-extraction-test.html       # Standalone PDF test
    └── api-test.html                  # Gemini API connectivity test
```

---

## 🚀 Getting Started (For Developers)

### Prerequisites
- Modern web browser (Chrome, Firefox, Safari, Edge)
- Node.js 18+ (for backend)
- Gemini API key (free from https://aistudio.google.com/app/apikey)

### Local Development Setup

```bash
# Clone the repository
git clone <repo-url>
cd master-study-manager

# For frontend testing
cd frontend
python3 -m http.server 8000
# Open http://localhost:8000

# For backend development
cd backend
npm install
npm run dev
# Vercel local development server starts
```

### Environment Variables

Create `.env` file in backend/:
```
GEMINI_API_KEY=your_actual_api_key_here
```

### Deployment

**Frontend:**
- Can be deployed to any static host (Vercel, Netlify, GitHub Pages)
- Single HTML file can also be used offline

**Backend:**
```bash
# Install Vercel CLI
npm install -g vercel

# Deploy
cd backend
vercel --prod
```

---

## 🎯 Next Steps & Roadmap

### Immediate (Week 1)
- [ ] Fix CORS issue with local server setup
- [ ] Implement complete frontend HTML structure
- [ ] Integrate PDF.js for text extraction
- [ ] Test Gemini API chapter extraction end-to-end

### Short-term (Week 2-3)
- [ ] Build dashboard with subject cards
- [ ] Implement progress visualization (graphs + heatmap)
- [ ] Create weekly planner view
- [ ] Add check-in modal system

### Medium-term (Week 4-6)
- [ ] Deploy backend to Vercel
- [ ] Implement AI chat companion
- [ ] Add milestone management
- [ ] Build data import/export

### Long-term (Future)
- [ ] Mobile app (React Native or PWA)
- [ ] Multi-user support (optional backend DB)
- [ ] Study analytics and insights
- [ ] Integration with calendar apps (Google Calendar, Outlook)
- [ ] Spaced repetition algorithm optimization
- [ ] Gamification (achievements, badges)

---

## 🤝 Contributing

This is currently a solo project built for personal/educational use. If you want to contribute:

1. Understand the design philosophy: **Reduce student anxiety through visibility and structure**
2. Keep the UI clean and motivating (not clinical or overwhelming)
3. Maintain the single-file frontend approach (easy distribution)
4. Test on mobile devices (many students study on phones)

---

## 📄 License

MIT License - Free to use, modify, and distribute

---

## 🙏 Acknowledgments

**Tools & Libraries:**
- PDF.js by Mozilla for client-side PDF processing
- Google Gemini API for AI-powered features
- Vercel for generous free hosting

**Inspiration:**
- Notion for clean card-based UI
- GitHub contribution graph for calendar heatmap
- Linear app for color usage and animations

---

## 📞 Support & Contact

**Issues Tracker:** (GitHub Issues when repo is public)
**Questions:** (Email or discussion forum TBD)

---

## 🔮 Vision

The ultimate goal is to create a tool that master's students **genuinely prefer** over commercial alternatives like Notion or Trello because it's:
- **Purpose-built** for academic semester management
- **Free and open-source** - no subscription fees
- **Privacy-focused** - all data stored locally
- **AI-enhanced** but not AI-dependent
- **Motivating** through visual progress and celebrations

**Success metric:** When students say *"I don't know how I'd manage my semester without this"*

---

*Last Updated: January 2025*
*Project Status: Design Complete, Implementation Starting*
*Version: 0.1.0-alpha*
