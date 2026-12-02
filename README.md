# GridPulse AI

GridPulse AI is a web-based electricity distribution monitoring and predictive maintenance platform. This repository currently establishes the initial dataset exploration structure.

## Project structure

- `datasets/raw/` — source datasets, kept unchanged for traceability.
- `notebooks/` — exploratory analysis notebooks.
- `ml-service/` — machine learning service implementation.
- `backend/` — Spring Boot API and PostgreSQL persistence foundation.
- `docker-compose.yml` — local PostgreSQL and backend services.
- `documentation/dataset-analysis/` — dataset notes, findings, and reports.

See [`backend/README.md`](backend/README.md) for backend prerequisites and startup instructions.

On this workstation, load the installed Java 17 and Maven into a PowerShell session with `. .\scripts\Use-GridPulseDevTools.ps1`.

## ETTm1 dataset

Place the original `ETTm1.csv` file in `datasets/raw/`. The ETTm1 benchmark contains 15-minute electricity transformer time-series observations and is commonly used for forecasting research. Source: [THUML Time-Series-Library dataset](https://huggingface.co/datasets/thuml/Time-Series-Library/blob/main/ETT-small/ETTm1.csv).

The ETT benchmark is a research dataset; it is not a substitute for validated GridPulse operational or failure data.

## Getting started

Open `notebooks/01_dataset_exploration.ipynb` in Jupyter. Install pandas, matplotlib, and jupyter in your chosen Python environment before running its cells.

datasets/raw/ETTm1.csv is currently a header-only placeholder because this environment could not reach the dataset host. Replace it with the original file from the source link above before running the exploration notebook.
