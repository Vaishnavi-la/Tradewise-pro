@echo off
setlocal enabledelayedexpansion

set "MAVEN_VERSION=3.9.9"
set "MAVEN_URL=https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/%MAVEN_VERSION%/apache-maven-%MAVEN_VERSION%-bin.zip"
set "MAVEN_HOME_DIR=%USERPROFILE%\.m2\wrapper\dists\apache-maven-%MAVEN_VERSION%"
set "MAVEN_BIN=%MAVEN_HOME_DIR%\apache-maven-%MAVEN_VERSION%\bin\mvn.cmd"

if not exist "%MAVEN_BIN%" (
    echo [mvnw] Downloading Apache Maven %MAVEN_VERSION%...
    powershell -NoProfile -ExecutionPolicy Bypass -Command "$ErrorActionPreference='Stop'; New-Item -ItemType Directory -Force -Path '%MAVEN_HOME_DIR%' | Out-Null; $zip=Join-Path '%MAVEN_HOME_DIR%' 'maven.zip'; Invoke-WebRequest -Uri '%MAVEN_URL%' -OutFile $zip; Expand-Archive -Path $zip -DestinationPath '%MAVEN_HOME_DIR%' -Force; Remove-Item $zip -Force"
    if errorlevel 1 (
        echo [mvnw] Failed to download Maven %MAVEN_VERSION%.
        exit /b 1
    )
)

call "%MAVEN_BIN%" %*
exit /b %ERRORLEVEL%
