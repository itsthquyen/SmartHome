FROM python:3.12-slim
RUN pip install --no-cache-dir platformio==6.1.18
WORKDIR /firmware
COPY platformio.ini .
RUN pio pkg install
COPY src ./src
RUN pio run
