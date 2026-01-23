// DOM Elements
const taskForm = document.getElementById('task-form');
const taskInput = document.getElementById('task-input');
const taskList = document.getElementById('task-list');
const emptyState = document.getElementById('empty-state');
const filterButtons = document.querySelectorAll('.filter-btn');
const addTaskBtn = document.getElementById('add-task-btn');

// Stats elements
const totalTasksEl = document.getElementById('total-tasks');
const completedTasksEl = document.getElementById('completed-tasks');
const pendingTasksEl = document.getElementById('pending-tasks');

// Task state
let tasks = JSON.parse(localStorage.getItem('tasks')) || [];
let currentFilter = 'all';
let editMode = false;
let editTaskId = null;

// Initialize the app
function init() {
    renderTasks();
    updateStats();
    
    // Load sample tasks if empty (only on first visit)
    if (tasks.length === 0 && !localStorage.getItem('taskorbit_first_visit')) {
        addSampleTasks();
        localStorage.setItem('taskorbit_first_visit', 'true');
    }
    
    // Event Listeners
    taskForm.addEventListener('submit', handleTaskSubmit);
    
    // Set up filter buttons
    filterButtons.forEach(button => {
        button.addEventListener('click', () => {
            // Update active filter button
            filterButtons.forEach(btn => btn.classList.remove('active'));
            button.classList.add('active');
            
            // Set current filter and re-render
            currentFilter = button.getAttribute('data-filter');
            renderTasks();
        });
    });
    
    // Mobile touch events for better UX
    setupTouchEvents();
}

// Handle task form submission
function handleTaskSubmit(e) {
    e.preventDefault();
    
    const taskText = taskInput.value.trim();
    
    if (taskText === '') {
        showNotification('Please enter a task!', 'warning');
        return;
    }
    
    if (editMode) {
        // Update existing task
        updateTask(editTaskId, taskText);
        editMode = false;
        editTaskId = null;
        addTaskBtn.innerHTML = '<i class="fas fa-plus"></i> <span class="btn-text">Add Task</span>';
        addTaskBtn.classList.remove('btn-success');
        addTaskBtn.classList.add('btn-primary');
    } else {
        // Add new task
        addTask(taskText);
    }
    
    // Clear input
    taskInput.value = '';
    taskInput.focus();
}

// Add a new task
function addTask(text) {
    const task = {
        id: Date.now(),
        text: text,
        completed: false,
        createdAt: new Date().toISOString()
    };
    
    tasks.push(task);
    saveTasks();
    renderTasks();
    updateStats();
    
    // Show notification
    showNotification('Task added successfully!', 'success');
}

// Update an existing task
function updateTask(id, newText) {
    tasks = tasks.map(task => {
        if (task.id === id) {
            return { ...task, text: newText };
        }
        return task;
    });
    
    saveTasks();
    renderTasks();
    updateStats();
    
    // Show notification
    showNotification('Task updated successfully!', 'success');
}

// Toggle task completion status
function toggleTaskCompletion(id) {
    tasks = tasks.map(task => {
        if (task.id === id) {
            return { ...task, completed: !task.completed };
        }
        return task;
    });
    
    saveTasks();
    renderTasks();
    updateStats();
    
    // Show notification
    const task = tasks.find(t => t.id === id);
    const message = task.completed ? 'Task marked as completed!' : 'Task marked as pending!';
    const type = task.completed ? 'success' : 'info';
    showNotification(message, type);
}

// Delete a task
function deleteTask(id) {
    // Mobile devices get a simpler confirmation
    if (window.innerWidth > 768) {
        if (!confirm('Are you sure you want to delete this task?')) {
            return;
        }
    }
    
    tasks = tasks.filter(task => task.id !== id);
    saveTasks();
    renderTasks();
    updateStats();
    
    // Show notification
    showNotification('Task deleted successfully!', 'danger');
}

// Enter edit mode for a task
function enterEditMode(id, text) {
    editMode = true;
    editTaskId = id;
    taskInput.value = text;
    taskInput.focus();
    addTaskBtn.innerHTML = '<i class="fas fa-save"></i> <span class="btn-text">Update Task</span>';
    addTaskBtn.classList.remove('btn-primary');
    addTaskBtn.classList.add('btn-success');
    
    showNotification('Edit mode activated. Update the task text and click "Update Task".', 'info');
}

// Filter tasks based on current filter
function getFilteredTasks() {
    switch(currentFilter) {
        case 'pending':
            return tasks.filter(task => !task.completed);
        case 'completed':
            return tasks.filter(task => task.completed);
        default:
            return tasks;
    }
}

// Render tasks to the DOM
function renderTasks() {
    const filteredTasks = getFilteredTasks();
    
    // Show/hide empty state
    if (filteredTasks.length === 0) {
        emptyState.style.display = 'block';
        taskList.innerHTML = '';
        
        // Set empty state message based on filter
        if (currentFilter === 'pending') {
            emptyState.querySelector('h3').textContent = 'No pending tasks';
            emptyState.querySelector('p').textContent = 'All tasks are completed!';
        } else if (currentFilter === 'completed') {
            emptyState.querySelector('h3').textContent = 'No completed tasks';
            emptyState.querySelector('p').textContent = 'Complete some tasks to see them here.';
        } else {
            emptyState.querySelector('h3').textContent = 'No tasks yet';
            emptyState.querySelector('p').textContent = 'Add a new task using the form above to get started!';
        }
    } else {
        emptyState.style.display = 'none';
        
        // Clear current tasks
        taskList.innerHTML = '';
        
        // Add each task to the list
        filteredTasks.forEach(task => {
            const taskItem = document.createElement('li');
            taskItem.className = `task-item ${task.completed ? 'completed' : ''}`;
            taskItem.setAttribute('data-id', task.id);
            
            taskItem.innerHTML = `
                <div class="task-content">
                    <input type="checkbox" class="task-checkbox" ${task.completed ? 'checked' : ''}>
                    <span class="task-text">${escapeHtml(task.text)}</span>
                </div>
                <div class="task-actions">
                    <button class="edit-btn" title="Edit task">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="delete-btn" title="Delete task">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            `;
            
            // Add event listeners to the task item
            const checkbox = taskItem.querySelector('.task-checkbox');
            const editBtn = taskItem.querySelector('.edit-btn');
            const deleteBtn = taskItem.querySelector('.delete-btn');
            
            checkbox.addEventListener('click', () => toggleTaskCompletion(task.id));
            editBtn.addEventListener('click', () => enterEditMode(task.id, task.text));
            deleteBtn.addEventListener('click', () => deleteTask(task.id));
            
            // Add long press for mobile
            let pressTimer;
            taskItem.addEventListener('touchstart', (e) => {
                pressTimer = setTimeout(() => {
                    // Long press action - show options
                    if (confirm('Quick action: Mark as completed?')) {
                        toggleTaskCompletion(task.id);
                    }
                }, 800); // 800ms long press
            });
            
            taskItem.addEventListener('touchend', () => {
                clearTimeout(pressTimer);
            });
            
            taskItem.addEventListener('touchmove', () => {
                clearTimeout(pressTimer);
            });
            
            taskList.appendChild(taskItem);
        });
    }
}

// Update statistics
function updateStats() {
    const totalTasks = tasks.length;
    const completedTasks = tasks.filter(task => task.completed).length;
    const pendingTasks = totalTasks - completedTasks;
    
    totalTasksEl.textContent = totalTasks;
    completedTasksEl.textContent = completedTasks;
    pendingTasksEl.textContent = pendingTasks;
    
    // Update color of stats based on completion
    if (completedTasks === totalTasks && totalTasks > 0) {
        completedTasksEl.style.color = 'var(--success)';
    } else {
        completedTasksEl.style.color = '';
    }
}

// Save tasks to local storage
function saveTasks() {
    localStorage.setItem('tasks', JSON.stringify(tasks));
}

// Show notification
function showNotification(message, type = 'info') {
    // Remove any existing notification
    const existingNotification = document.querySelector('.notification');
    if (existingNotification) {
        existingNotification.remove();
    }
    
    // Create notification element
    const notification = document.createElement('div');
    notification.className = 'notification';
    notification.textContent = message;
    
    // Set color based on type
    switch(type) {
        case 'success':
            notification.style.backgroundColor = 'var(--success)';
            break;
        case 'warning':
            notification.style.backgroundColor = 'var(--warning)';
            break;
        case 'danger':
            notification.style.backgroundColor = 'var(--danger)';
            break;
        default:
            notification.style.backgroundColor = 'var(--primary)';
    }
    
    // Add to DOM
    document.body.appendChild(notification);
    
    // Remove after 3 seconds
    setTimeout(() => {
        notification.style.animation = 'slideOut 0.3s ease forwards';
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }, 3000);
}

// Add some sample tasks on first load
function addSampleTasks() {
    const sampleTasks = [
        'Complete TaskOrbit project',
        'Study JavaScript DOM manipulation',
        'Prepare for college presentation',
        'Buy groceries',
        'Schedule dentist appointment',
        'Learn about Local Storage in JavaScript',
        'Practice CSS Flexbox and Grid',
        'Create a responsive design for mobile'
    ];
    
    sampleTasks.forEach((task, index) => {
        const taskObj = {
            id: Date.now() + index,
            text: task,
            completed: index < 3, // First 3 tasks are completed
            createdAt: new Date().toISOString()
        };
        
        tasks.push(taskObj);
    });
    
    saveTasks();
    renderTasks();
    updateStats();
    
    showNotification('Welcome to TaskOrbit! Sample tasks have been loaded.', 'info');
}

// Setup touch events for mobile
function setupTouchEvents() {
    // Prevent form submission on mobile when pressing enter on virtual keyboard
    taskInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter' && window.innerWidth <= 768) {
            // On mobile, blur the input to hide keyboard after submission
            setTimeout(() => {
                taskInput.blur();
            }, 100);
        }
    });
}

// Utility function to escape HTML
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', init);