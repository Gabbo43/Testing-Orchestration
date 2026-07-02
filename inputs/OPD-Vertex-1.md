# OPD-Vertex – A Privacy-Preserving AI Clinical Assistant

## 1. Project Vision

To develop a locally hosted, end-to-end OPD (Outpatient Department) management
system that automates the transition from patient consultation to digital prescription. The
system uses open-source voice and language models to ensure that sensitive medical
data never leaves the clinic's local network.

## 2. Core Features

- **Patient Appointment Portal:** A system to manage patient queues and scheduling.
- **Privacy-First Transcription:** Real-time speech-to-text using local models (e.g., Faster-Whisper).
- **Intelligent Summarization:** Any open source LLM to convert dialogue into a structured Note and Outpatient Department (OPD) prescription.
- **Suggestive Mode:** A "safety net" feature where the LLM flags potential omissions or standard-of-care suggestions based on its training to the doctor or nurse that they might have missed during the interaction with the patient.
- **Verified Prescription Engine:** A UI for doctors to review, edit, and approve prescriptions sent via secure email.

## 3. Technical Stack (suggestion only — you are free to choose your own)

- **Voice Model:** e.g., Faster-Whisper (Local).
- **Language Model:** Llama 3.1 8B or Mistral-7B-v0.3, or MedGemma (hosted via Ollama or vLLM).
- **Backend:** Python FastAPI
- **Frontend:** React.js (for a responsive Doctor Dashboard).
- **Database:** PostgreSQL (for relational appointment/patient data).
- **PDF Generation:** ReportLab (Python-based).

## 4. System Workflow & "Suggestive Mode"

1. **Booking:** Patient books an appointment; data is stored in the Priority Queue.
2. **Consultation:** The doctor/nurse starts the session; Faster-Whisper records and transcribes locally.
3. **Processing:** The transcript is sent to the Local LLM that generates the structured Note and Outpatient Department (OPD) prescription.
4. **Suggestive Logic (to aid Dr. or Nurse):** The LLM is prompted with a system instruction:

   > "Analyze this transcript. If the patient mentions 'Chronic Cough' and the doctor does not mention 'Chest X-Ray', add a suggestion in the 'Clinical Alerts' section."

5. **Review:** The Doctor reviews the generated summary and suggestion, clicks "Approve."
6. **Output:** A PDF is generated and emailed instantly to the patient.

## Minimum Project Acceptability Requirement

- It must be designed as a component-based system, with any part of the system easy to switch and modify.
- All the AI models (for transcribing, summary, suggestion) used should be locally hosted and open-sourced. Private LLMs like ChatGPT and Gemini are **not allowed**.

> **Note:** Project focus must be on loosely coupled "Componentized System Design," not a beautiful UI. It is totally OK to demo the system without a UI.
