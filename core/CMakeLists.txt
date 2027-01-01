cmake_minimum_required(VERSION 3.24)
project(SkyPromptCore CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
if(NOT CMAKE_BUILD_TYPE)
  set(CMAKE_BUILD_TYPE Release)
endif()

# Without contraction, a Mac, a Linux server and a browser all compute exactly the same positions.
add_compile_options(-Wall -Wextra -Werror -ffp-contract=off)

set(SOURCES src/api.cpp src/assign.cpp src/formation.cpp src/relief.cpp src/safety.cpp src/shape.cpp src/show.cpp src/surface.cpp)

if(EMSCRIPTEN)
  # One thread: GitHub Pages can't send the headers that WebAssembly threads need.
  add_executable(skyprompt ${SOURCES})
  target_compile_options(skyprompt PRIVATE -msimd128 -fno-exceptions -fno-rtti)
  target_link_options(skyprompt PRIVATE
    --no-entry -sMODULARIZE -sEXPORT_ES6 -sENVIRONMENT=web,worker,node -sFILESYSTEM=0
    -sINITIAL_MEMORY=64MB -sSTACK_SIZE=1MB
    -sEXPORTED_FUNCTIONS=_malloc,_free -sEXPORTED_RUNTIME_METHODS=HEAPF32,HEAPU8)
  set_target_properties(skyprompt PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY ${CMAKE_CURRENT_SOURCE_DIR}/../web/src/core/build)
else()
  add_library(skyprompt SHARED ${SOURCES})  # for Python
  target_include_directories(skyprompt PUBLIC src)
  enable_testing()
  add_subdirectory(tests)
endif()
