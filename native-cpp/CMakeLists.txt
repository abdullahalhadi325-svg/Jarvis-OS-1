cmake_minimum_required(VERSION 3.22.1)
project(jarvis_ai LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

if(NOT ANDROID_ABI STREQUAL "arm64-v8a")
    message(WARNING "Jarvis OS native AI runtime is tuned for arm64-v8a; current ABI is ${ANDROID_ABI}")
endif()

set(THIRD_PARTY_DIR "${CMAKE_CURRENT_SOURCE_DIR}/third_party")
set(LLAMA_CPP_DIR "${THIRD_PARTY_DIR}/llama.cpp" CACHE PATH "Path to llama.cpp source tree")
set(SHERPA_ONNX_DIR "${THIRD_PARTY_DIR}/sherpa-onnx" CACHE PATH "Path to sherpa-onnx headers and prebuilt arm64-v8a libs")

set(BUILD_SHARED_LIBS OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_TESTS OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_EXAMPLES OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_SERVER OFF CACHE BOOL "" FORCE)
set(LLAMA_BUILD_COMMON OFF CACHE BOOL "" FORCE)
set(LLAMA_CURL OFF CACHE BOOL "" FORCE)
set(GGML_OPENMP OFF CACHE BOOL "" FORCE)
set(GGML_LLAMAFILE OFF CACHE BOOL "" FORCE)
set(GGML_NATIVE OFF CACHE BOOL "" FORCE)

option(JARVIS_ENABLE_VULKAN "Enable Vulkan GPU offload in ggml" OFF)
if(JARVIS_ENABLE_VULKAN)
    set(GGML_VULKAN ON CACHE BOOL "" FORCE)
else()
    set(GGML_VULKAN OFF CACHE BOOL "" FORCE)
endif()

if(EXISTS "${LLAMA_CPP_DIR}/CMakeLists.txt")
    add_subdirectory("${LLAMA_CPP_DIR}" "${CMAKE_CURRENT_BINARY_DIR}/llama_build" EXCLUDE_FROM_ALL)
else()
    message(FATAL_ERROR "llama.cpp sources not found at ${LLAMA_CPP_DIR}. Run CI fetch step or clone llama.cpp.")
endif()

set(SHERPA_INCLUDE_DIR "${SHERPA_ONNX_DIR}/include")
set(SHERPA_LIB_DIR "${SHERPA_ONNX_DIR}/jniLibs/${ANDROID_ABI}")

if(NOT EXISTS "${SHERPA_INCLUDE_DIR}/sherpa-onnx/c-api/c-api.h")
    message(FATAL_ERROR "sherpa-onnx c-api.h not found at ${SHERPA_INCLUDE_DIR}")
endif()

add_library(sherpa-onnx-c-api SHARED IMPORTED)
set_target_properties(sherpa-onnx-c-api PROPERTIES
    IMPORTED_LOCATION "${SHERPA_LIB_DIR}/libsherpa-onnx-c-api.so"
)

add_library(onnxruntime SHARED IMPORTED)
set_target_properties(onnxruntime PROPERTIES
    IMPORTED_LOCATION "${SHERPA_LIB_DIR}/libonnxruntime.so"
)

add_library(jarvis_ai SHARED
    llama_bridge.cpp
    speech_bridge.cpp
)

target_include_directories(jarvis_ai PRIVATE
    "${LLAMA_CPP_DIR}/include"
    "${LLAMA_CPP_DIR}/ggml/include"
    "${SHERPA_INCLUDE_DIR}"
)

target_compile_options(jarvis_ai PRIVATE
    -O3
    -fvisibility=hidden
    -ffunction-sections
    -fdata-sections
    -Wall
    -Wextra
)

if(ANDROID_ABI STREQUAL "arm64-v8a")
    target_compile_options(jarvis_ai PRIVATE -march=armv8-a+fp16)
endif()

target_link_options(jarvis_ai PRIVATE
    -Wl,--gc-sections
    -Wl,-z,max-page-size=16384
)

find_library(ANDROID_LOG_LIB log)
find_library(ANDROID_SYS_LIB android)

target_link_libraries(jarvis_ai PRIVATE
    llama
    sherpa-onnx-c-api
    onnxruntime
    ${ANDROID_LOG_LIB}
    ${ANDROID_SYS_LIB}
)
